import { Router, Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../../config/prisma';
import { env } from '../../config/env';
import { sendSuccess, sendError } from '../../utils/response';
import { requireAuth, requireRole, AuthUserPayload } from '../../middlewares/auth';
import { uploadRateLimiter } from '../../middlewares/rateLimit';
import {
  ProviderSearchQuerySchema,
  ProviderProfileUpdateSchema,
  ProviderOnboardingSchema,
  ServiceCreateSchema,
  ServiceUpdateSchema,
  SetAvailabilityRulesSchema,
  AvailabilityExceptionSchema,
  AvailabilityQuerySchema,
} from '@bookwise/shared';
import { computeDayAvailability, getIstDateAndMinutes } from './availability.engine';
import {
  calculateFinancialMetrics,
  calculateConversionMetrics,
  calculateLocalityDemand,
} from '../analytics/analytics.engine';
import {
  validateAndDecodeImage,
  uploadImageToSupabase,
  deleteProviderPhotoFromSupabase,
} from '../../utils/imageUpload';

function withProviderAvatar<T extends { user?: { avatarUrl?: string | null } | null }>(
  provider: T
): Omit<T, 'user'> & { avatarUrl: string | null } {
  const { user, ...rest } = provider as any;
  return {
    ...rest,
    avatarUrl: user?.avatarUrl ?? null,
  };
}

function resolveOptionalAuthUser(req: Request): AuthUserPayload | null {
  const token =
    req.cookies?.accessToken ||
    (req.headers.authorization?.startsWith('Bearer ')
      ? req.headers.authorization.split(' ')[1]
      : null);
  if (!token) return null;
  try {
    return jwt.verify(token, env.JWT_ACCESS_SECRET) as AuthUserPayload;
  } catch {
    return null;
  }
}

const router = Router();

// =============================================================================
// PROVIDER SELF-MANAGEMENT ROUTES (/me)
// =============================================================================

/**
 * Get currently authenticated provider's full profile
 */
router.get('/me', requireAuth, requireRole('PROVIDER'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const provider = await prisma.provider.findUnique({
      where: { userId: req.user!.userId },
      include: {
        user: { select: { avatarUrl: true } },
        category: true,
        services: {
          orderBy: { createdAt: 'desc' },
        },
        availabilityRules: {
          orderBy: { dayOfWeek: 'asc' },
        },
        availabilityExceptions: {
          where: {
            date: { gte: new Date().toISOString().split('T')[0] },
          },
          orderBy: { date: 'asc' },
        },
      },
    });

    if (!provider) {
      return sendError(res, 'Provider profile not found for this user', 404, 'NOT_FOUND');
    }

    return sendSuccess(res, withProviderAvatar(provider));
  } catch (error) {
    return next(error);
  }
});

/**
 * Get authenticated provider's performance analytics & revenue breakdown
 */
router.get('/me/analytics', requireAuth, requireRole('PROVIDER'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const provider = await prisma.provider.findUnique({
      where: { userId: req.user!.userId },
    });

    if (!provider) {
      return sendError(res, 'Provider profile not found for this user', 404, 'NOT_FOUND');
    }

    const [bookings, reviews, unreadMessagesCount] = await Promise.all([
      prisma.booking.findMany({
        where: { providerId: provider.id, status: { not: 'expired' } },
        select: {
          id: true,
          totalAmount: true,
          status: true,
          startTs: true,
          createdAt: true,
          customerAddress: true,
          customerId: true,
          service: { select: { id: true, title: true } },
          payment: { select: { status: true, amount: true } },
        },
      }),
      prisma.review.findMany({
        where: { providerId: provider.id, isFlagged: false },
        select: { rating: true, createdAt: true },
      }),
      prisma.message.count({
        where: { receiverId: req.user!.userId, isRead: false },
      }),
    ]);

    const bookingRecords = bookings.map((b: any) => ({
      id: b.id,
      totalAmount: Number(b.totalAmount),
      status: b.status,
      createdAt: b.createdAt,
      customerAddress: b.customerAddress,
      customerId: b.customerId,
    }));

    const financials = calculateFinancialMetrics(bookingRecords, 0.10);

    // Real payment collection vs booking value (never count pending payments as collected)
    let totalBookingValue = 0;
    let collectedPayments = 0;
    const now = new Date();
    const todayIst = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

    let todayBookingsCount = 0;
    let upcomingBookingsCount = 0;
    const serviceMap = new Map<
      string,
      { serviceId: string; title: string; bookingsCount: number; completedCount: number; bookingValue: number }
    >();

    for (const b of bookings as any[]) {
      const amount = Number(b.totalAmount);
      if (b.status !== 'cancelled' && b.status !== 'expired') {
        totalBookingValue += amount;
        if (b.payment?.status === 'completed') {
          collectedPayments += Number(b.payment.amount || amount);
        }
        const startIstDate = new Date(b.startTs).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
        if (startIstDate === todayIst) {
          todayBookingsCount += 1;
        }
        if (new Date(b.startTs).getTime() >= now.getTime()) {
          upcomingBookingsCount += 1;
        }
      }

      if (b.service?.id) {
        const current = serviceMap.get(b.service.id) || {
          serviceId: b.service.id,
          title: b.service.title,
          bookingsCount: 0,
          completedCount: 0,
          bookingValue: 0,
        };
        current.bookingsCount += 1;
        if (b.status === 'completed') current.completedCount += 1;
        if (b.status !== 'cancelled' && b.status !== 'expired') {
          current.bookingValue += amount;
        }
        serviceMap.set(b.service.id, current);
      }
    }

    const pendingPaymentAmount = Math.max(0, Math.round((totalBookingValue - collectedPayments) * 100) / 100);
    const pendingCount = bookings.filter((b: any) => b.status === 'pending').length;
    const confirmedCount = bookings.filter((b: any) => b.status === 'confirmed').length;
    const inProgressCount = bookings.filter((b: any) => b.status === 'in_progress').length;
    const completedCount = bookings.filter((b: any) => b.status === 'completed').length;
    const cancelledCount = bookings.filter((b: any) => b.status === 'cancelled').length;
    const customerIds = bookings.map((b: any) => b.customerId);

    const conversion = calculateConversionMetrics(
      bookings.length,
      confirmedCount + inProgressCount,
      completedCount,
      cancelledCount,
      customerIds
    );

    const localityDemand = calculateLocalityDemand(
      bookings
        .filter((b: any) => b.status !== 'cancelled')
        .map((b: any) => ({
          customerAddress: b.customerAddress,
          totalAmount: Number(b.totalAmount),
        }))
    );

    const ratingDistribution: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    for (const r of reviews) {
      const rounded = Math.min(5, Math.max(1, Math.round(r.rating)));
      ratingDistribution[rounded] = (ratingDistribution[rounded] || 0) + 1;
    }

    return sendSuccess(res, {
      providerId: provider.id,
      businessName: provider.businessName,
      isVerified: provider.isVerified,
      bayesianRating: provider.ratingAverage,
      totalReviewsCount: provider.ratingCount,
      ratingDistribution,
      kpis: {
        todayBookingsCount,
        upcomingBookingsCount,
        pendingBookingsCount: pendingCount,
        confirmedBookingsCount: confirmedCount + inProgressCount,
        completedBookingsCount: completedCount,
        cancelledBookingsCount: cancelledCount,
        totalBookingsCount: bookings.length,
        totalBookingValue: Math.round(totalBookingValue * 100) / 100,
        collectedPayments: Math.round(collectedPayments * 100) / 100,
        pendingPaymentAmount,
        unreadMessagesCount,
      },
      servicePerformance: Array.from(serviceMap.values()).sort((a, b) => b.bookingValue - a.bookingValue),
      financials,
      conversion,
      localityDemand,
    });
  } catch (error) {
    return next(error);
  }
});

/**
 * Update authenticated provider's profile
 */
router.put('/me', requireAuth, requireRole('PROVIDER'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = ProviderProfileUpdateSchema.parse(req.body);

    const provider = await prisma.provider.findUnique({
      where: { userId: req.user!.userId },
    });

    if (!provider) {
      return sendError(res, 'Provider profile not found', 404, 'NOT_FOUND');
    }

    if (data.categoryId) {
      const category = await prisma.category.findUnique({
        where: { id: data.categoryId },
      });
      if (!category) {
        return sendError(res, 'The selected service category does not exist', 404, 'CATEGORY_NOT_FOUND');
      }
    }

    const updated = await prisma.provider.update({
      where: { id: provider.id },
      data: {
        ...data,
      },
      include: {
        user: { select: { avatarUrl: true } },
        category: true,
      },
    });

    return sendSuccess(res, withProviderAvatar(updated));
  } catch (error) {
    return next(error);
  }
});

/**
 * Upload or replace authenticated provider's business photo
 */
router.post('/me/photo', requireAuth, requireRole('PROVIDER'), uploadRateLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const provider = await prisma.provider.findUnique({
      where: { userId: req.user!.userId },
      select: { id: true, userId: true },
    });

    if (!provider) {
      return sendError(res, 'Provider profile not found', 404, 'NOT_FOUND');
    }

    const rawImage = req.body?.image || req.body?.dataUrl;
    const decoded = validateAndDecodeImage(rawImage);
    const secureUrl = await uploadImageToSupabase(decoded, provider.id);

    await prisma.user.update({
      where: { id: provider.userId },
      data: { avatarUrl: secureUrl },
    });

    return sendSuccess(res, { avatarUrl: secureUrl });
  } catch (error) {
    return next(error);
  }
});

/**
 * Remove authenticated provider's business photo
 */
router.delete('/me/photo', requireAuth, requireRole('PROVIDER'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const provider = await prisma.provider.findUnique({
      where: { userId: req.user!.userId },
      select: { id: true, userId: true },
    });

    if (!provider) {
      return sendError(res, 'Provider profile not found', 404, 'NOT_FOUND');
    }

    await deleteProviderPhotoFromSupabase(provider.id);

    await prisma.user.update({
      where: { id: provider.userId },
      data: { avatarUrl: null },
    });

    return sendSuccess(res, { avatarUrl: null });
  } catch (error) {
    return next(error);
  }
});

/**
 * Onboard new provider profile (initial creation / customer upgrade)
 */
router.post('/onboard', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const existing = await prisma.provider.findUnique({
      where: { userId: req.user!.userId },
    });

    if (existing) {
      return sendError(res, 'Provider profile already exists', 409, 'ALREADY_EXISTS');
    }

    const input = ProviderOnboardingSchema.parse(req.body);

    const category = await prisma.category.findUnique({
      where: { id: input.categoryId },
    });

    if (!category) {
      return sendError(res, 'The selected service category does not exist', 404, 'CATEGORY_NOT_FOUND');
    }

    // Providers must be reviewed and approved by an admin before public listing.
    // In production, isVerified is ALWAYS false. In non-production, it defaults to false
    // unless AUTO_VERIFY_PROVIDERS is explicitly set to 'true'.
    const isVerified =
      process.env.NODE_ENV !== 'production' && process.env.AUTO_VERIFY_PROVIDERS === 'true';

    const [newProvider] = await prisma.$transaction([
      prisma.provider.create({
        data: {
          userId: req.user!.userId,
          businessName: input.businessName,
          bio: input.bio,
          categoryId: input.categoryId,
          address: input.address,
          city: input.city || 'Mumbai',
          state: input.state || 'Maharashtra',
          postalCode: input.postalCode,
          latitude: input.latitude,
          longitude: input.longitude,
          serviceRadiusKm: input.serviceRadiusKm || 15,
          hourlyRate: input.hourlyRate,
          isVerified,
        },
        include: {
          category: true,
        },
      }),
      prisma.user.update({
        where: { id: req.user!.userId },
        data: { role: 'PROVIDER' },
      }),
    ]);

    return sendSuccess(res, newProvider, 201);
  } catch (error) {
    return next(error);
  }
});

// =============================================================================
// PROVIDER AVAILABILITY RULES & EXCEPTIONS
// =============================================================================

/**
 * Get availability rules & upcoming exceptions for authenticated provider
 */
router.get(
  '/me/availability',
  requireAuth,
  requireRole('PROVIDER'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const provider = await prisma.provider.findUnique({
        where: { userId: req.user!.userId },
        select: { id: true },
      });

      if (!provider) {
        return sendError(res, 'Provider profile not found', 404, 'NOT_FOUND');
      }

      const [rules, exceptions] = await Promise.all([
        prisma.availabilityRule.findMany({
          where: { providerId: provider.id },
          orderBy: { dayOfWeek: 'asc' },
        }),
        prisma.availabilityException.findMany({
          where: {
            providerId: provider.id,
            date: { gte: getIstDateAndMinutes(new Date()).date },
          },
          orderBy: { date: 'asc' },
        }),
      ]);

      return sendSuccess(res, { rules, exceptions });
    } catch (error) {
      return next(error);
    }
  }
);

/**
 * Replace weekly availability rules
 */
router.put(
  '/me/availability/rules',
  requireAuth,
  requireRole('PROVIDER'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { rules } = SetAvailabilityRulesSchema.parse(req.body);

      const provider = await prisma.provider.findUnique({
        where: { userId: req.user!.userId },
        select: { id: true },
      });

      if (!provider) {
        return sendError(res, 'Provider profile not found', 404, 'NOT_FOUND');
      }

      // Delete existing and bulk create new rules inside a transaction
      const result = await prisma.$transaction(async (tx) => {
        await tx.availabilityRule.deleteMany({
          where: { providerId: provider.id },
        });

        const created = await Promise.all(
          rules.map((rule) =>
            tx.availabilityRule.create({
              data: {
                providerId: provider.id,
                dayOfWeek: rule.dayOfWeek,
                startTime: rule.startTime,
                endTime: rule.endTime,
                slotDurationMinutes: rule.slotDurationMinutes || 60,
                isActive: rule.isActive ?? true,
              },
            })
          )
        );

        return created;
      });

      return sendSuccess(res, result);
    } catch (error) {
      return next(error);
    }
  }
);

/**
 * Add / update a date exception (e.g., day off or custom hours)
 */
router.post(
  '/me/availability/exceptions',
  requireAuth,
  requireRole('PROVIDER'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = AvailabilityExceptionSchema.parse(req.body);

      const provider = await prisma.provider.findUnique({
        where: { userId: req.user!.userId },
        select: { id: true },
      });

      if (!provider) {
        return sendError(res, 'Provider profile not found', 404, 'NOT_FOUND');
      }

      const exception = await prisma.availabilityException.upsert({
        where: {
          providerId_date: {
            providerId: provider.id,
            date: input.date,
          },
        },
        update: {
          isAvailable: input.isAvailable,
          startTime: input.startTime,
          endTime: input.endTime,
          reason: input.reason,
        },
        create: {
          providerId: provider.id,
          date: input.date,
          isAvailable: input.isAvailable,
          startTime: input.startTime,
          endTime: input.endTime,
          reason: input.reason,
        },
      });

      return sendSuccess(res, exception);
    } catch (error) {
      return next(error);
    }
  }
);

/**
 * Delete a date exception
 */
router.delete(
  '/me/availability/exceptions/:exceptionId',
  requireAuth,
  requireRole('PROVIDER'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const provider = await prisma.provider.findUnique({
        where: { userId: req.user!.userId },
        select: { id: true },
      });

      if (!provider) {
        return sendError(res, 'Provider profile not found', 404, 'NOT_FOUND');
      }

      const exception = await prisma.availabilityException.findFirst({
        where: {
          id: req.params.exceptionId,
          providerId: provider.id,
        },
      });

      if (!exception) {
        return sendError(res, 'Exception not found or unauthorized', 404, 'NOT_FOUND');
      }

      await prisma.availabilityException.delete({
        where: { id: exception.id },
      });

      return sendSuccess(res, { message: 'Exception deleted successfully' });
    } catch (error) {
      return next(error);
    }
  }
);

// =============================================================================
// PROVIDER SERVICES MANAGEMENT
// =============================================================================

/**
 * Create a new service for the authenticated provider
 */
router.post(
  '/services',
  requireAuth,
  requireRole('PROVIDER'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = ServiceCreateSchema.parse(req.body);

      const provider = await prisma.provider.findUnique({
        where: { userId: req.user!.userId },
      });

      if (!provider) {
        return sendError(res, 'Provider profile not found', 404, 'NOT_FOUND');
      }

      const service = await prisma.service.create({
        data: {
          providerId: provider.id,
          categoryId: provider.categoryId,
          title: input.title,
          description: input.description,
          price: input.price,
          durationMinutes: input.durationMinutes || 60,
          photos: input.photos || [],
          isActive: input.isActive ?? true,
        },
      });

      return sendSuccess(res, service, 201);
    } catch (error) {
      return next(error);
    }
  }
);

/**
 * Update an existing service
 */
router.put(
  '/services/:serviceId',
  requireAuth,
  requireRole('PROVIDER'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = ServiceUpdateSchema.parse(req.body);

      const provider = await prisma.provider.findUnique({
        where: { userId: req.user!.userId },
        select: { id: true },
      });

      if (!provider) {
        return sendError(res, 'Provider profile not found', 404, 'NOT_FOUND');
      }

      const existing = await prisma.service.findFirst({
        where: {
          id: req.params.serviceId,
          providerId: provider.id,
        },
      });

      if (!existing) {
        return sendError(res, 'Service not found or unauthorized', 404, 'NOT_FOUND');
      }

      const updated = await prisma.service.update({
        where: { id: existing.id },
        data: input,
      });

      return sendSuccess(res, updated);
    } catch (error) {
      return next(error);
    }
  }
);

/**
 * Delete / deactivate a service
 */
router.delete(
  '/services/:serviceId',
  requireAuth,
  requireRole('PROVIDER'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const provider = await prisma.provider.findUnique({
        where: { userId: req.user!.userId },
        select: { id: true },
      });

      if (!provider) {
        return sendError(res, 'Provider profile not found', 404, 'NOT_FOUND');
      }

      const existing = await prisma.service.findFirst({
        where: {
          id: req.params.serviceId,
          providerId: provider.id,
        },
      });

      if (!existing) {
        return sendError(res, 'Service not found or unauthorized', 404, 'NOT_FOUND');
      }

      // Check if service has any past or pending bookings
      const bookingCount = await prisma.booking.count({
        where: { serviceId: existing.id },
      });

      if (bookingCount > 0) {
        // Soft delete / deactivate so historical bookings remain valid
        const deactivated = await prisma.service.update({
          where: { id: existing.id },
          data: { isActive: false },
        });
        return sendSuccess(res, {
          message: 'Service has existing bookings and has been marked inactive',
          service: deactivated,
        });
      }

      await prisma.service.delete({
        where: { id: existing.id },
      });

      return sendSuccess(res, { message: 'Service deleted permanently' });
    } catch (error) {
      return next(error);
    }
  }
);

// =============================================================================
// PUBLIC PROVIDER & AVAILABILITY ENGINE ENDPOINTS
// =============================================================================

/**
 * Public: Compute available slots for a given provider, date, and optional service/duration
 */
router.get('/:id/availability', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const query = AvailabilityQuerySchema.parse(req.query);
    const providerId = req.params.id;
    const authUser = resolveOptionalAuthUser(req);

    // Check provider existence
    const provider = await prisma.provider.findUnique({
      where: { id: providerId },
      include: {
        availabilityRules: { where: { isActive: true } },
        availabilityExceptions: { where: { date: query.date } },
      },
    });

    const isOwnerOrAdmin =
      Boolean(authUser) &&
      (authUser!.role === 'ADMIN' || (provider && authUser!.userId === provider.userId));

    if (!provider || (!provider.isVerified && !isOwnerOrAdmin)) {
      return sendError(res, 'Provider not found', 404, 'NOT_FOUND');
    }

    // Determine slot duration
    let durationMinutes = query.durationMinutes || 60;
    if (query.serviceId) {
      const service = await prisma.service.findFirst({
        where: { id: query.serviceId, providerId },
      });
      if (service) {
        durationMinutes = service.durationMinutes;
      }
    }

    // Fetch provider bookings for this specific date range
    // Start of day to End of day in IST (+05:30)
    const dayStart = new Date(`${query.date}T00:00:00+05:30`);
    const dayEnd = new Date(`${query.date}T23:59:59.999+05:30`);

    const bookings = await prisma.booking.findMany({
      where: {
        providerId,
        ...(query.excludeBookingId ? { id: { not: query.excludeBookingId } } : {}),
        startTs: { lte: dayEnd },
        endTs: { gte: dayStart },
        status: { in: ['pending', 'confirmed', 'in_progress'] },
      },
      select: {
        startTs: true,
        endTs: true,
        status: true,
        heldUntil: true,
      },
    });

    // Run the pure availability engine
    const dayAvailability = computeDayAvailability({
      date: query.date,
      durationMinutes,
      rules: provider.availabilityRules,
      exceptions: provider.availabilityExceptions,
      bookings,
      currentTime: new Date(),
    });

    return sendSuccess(res, dayAvailability);
  } catch (error) {
    return next(error);
  }
});

/**
 * Public: Get services offered by a provider
 */
router.get('/:id/services', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const authUser = resolveOptionalAuthUser(req);
    const provider = await prisma.provider.findUnique({
      where: { id: req.params.id },
      select: { id: true, userId: true, isVerified: true },
    });

    const isOwnerOrAdmin =
      Boolean(authUser) &&
      (authUser!.role === 'ADMIN' || (provider && authUser!.userId === provider.userId));

    if (!provider || (!provider.isVerified && !isOwnerOrAdmin)) {
      return sendError(res, 'Provider not found', 404, 'NOT_FOUND');
    }

    const services = await prisma.service.findMany({
      where: {
        providerId: req.params.id,
        isActive: true,
      },
      orderBy: { price: 'asc' },
    });

    return sendSuccess(res, services);
  } catch (error) {
    return next(error);
  }
});

/**
 * Public: Search providers with category, coordinates, sorting, and pagination
 */
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const query = ProviderSearchQuerySchema.parse(req.query);
    const skip = (query.page - 1) * query.limit;

    const where: any = {
      isVerified: true,
    };
    const andConditions: any[] = [];

    if (query.categoryId) {
      where.categoryId = query.categoryId;
    } else if (query.categorySlug) {
      where.category = { slug: query.categorySlug };
    }

    if (query.minRating !== undefined) {
      where.ratingAverage = { gte: query.minRating };
    }

    if (query.minPrice !== undefined || query.maxPrice !== undefined) {
      where.hourlyRate = {};
      if (query.minPrice !== undefined) where.hourlyRate.gte = query.minPrice;
      if (query.maxPrice !== undefined) where.hourlyRate.lte = query.maxPrice;
    }

    if (query.locality) {
      andConditions.push({
        OR: [
          { address: { contains: query.locality, mode: 'insensitive' } },
          { city: { contains: query.locality, mode: 'insensitive' } },
        ],
      });
    }

    if (query.postalCode) {
      andConditions.push({
        postalCode: { contains: query.postalCode, mode: 'insensitive' },
      });
    }

    if (query.searchQuery) {
      andConditions.push({
        OR: [
          { businessName: { contains: query.searchQuery, mode: 'insensitive' } },
          { bio: { contains: query.searchQuery, mode: 'insensitive' } },
          { city: { contains: query.searchQuery, mode: 'insensitive' } },
          { address: { contains: query.searchQuery, mode: 'insensitive' } },
          { postalCode: { contains: query.searchQuery, mode: 'insensitive' } },
          { category: { name: { contains: query.searchQuery, mode: 'insensitive' } } },
          {
            services: {
              some: {
                isActive: true,
                OR: [
                  { title: { contains: query.searchQuery, mode: 'insensitive' } },
                  { description: { contains: query.searchQuery, mode: 'insensitive' } },
                ],
              },
            },
          },
        ],
      });
    }

    if (andConditions.length > 0) {
      where.AND = andConditions;
    }

    const orderBy: any =
      query.sortBy === 'top_rated'
        ? [{ ratingAverage: 'desc' }, { ratingCount: 'desc' }]
        : query.sortBy === 'price_asc'
        ? { hourlyRate: 'asc' }
        : query.sortBy === 'price_desc'
        ? { hourlyRate: 'desc' }
        : query.sortBy === 'most_reviewed'
        ? [{ ratingCount: 'desc' }, { ratingAverage: 'desc' }]
        : query.sortBy === 'recently_verified'
        ? { updatedAt: 'desc' }
        : [{ bayesianRating: 'desc' }, { ratingCount: 'desc' }];

    let providers: any[];
    let total: number;

    // Spatial geo-search filtering if coordinates provided
    if (query.lat !== undefined && query.lng !== undefined) {
      const originLat = query.lat;
      const originLng = query.lng;
      const maxRadius = query.radiusKm || 15;

      const matchingProviders = await prisma.provider.findMany({
        where,
        include: {
          user: { select: { avatarUrl: true } },
          category: true,
          services: {
            where: { isActive: true },
            orderBy: { price: 'asc' },
            take: 3,
          },
        },
        orderBy,
      });

      const withDistance = matchingProviders.map((p) => {
        const R = 6371;
        const dLat = ((p.latitude - originLat) * Math.PI) / 180;
        const dLon = ((p.longitude - originLng) * Math.PI) / 180;
        const a =
          Math.sin(dLat / 2) * Math.sin(dLat / 2) +
          Math.cos((originLat * Math.PI) / 180) *
            Math.cos((p.latitude * Math.PI) / 180) *
            Math.sin(dLon / 2) *
            Math.sin(dLon / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        const distanceKm = Math.round(R * c * 10) / 10;

        return {
          ...withProviderAvatar(p),
          distanceKm,
        };
      });

      const filtered = withDistance.filter((p) => p.distanceKm <= maxRadius);

      if (query.sortBy === 'nearest') {
        filtered.sort((a, b) => a.distanceKm - b.distanceKm);
      }

      total = filtered.length;
      providers = filtered.slice(skip, skip + query.limit);
    } else {
      const [count, rows] = await Promise.all([
        prisma.provider.count({ where }),
        prisma.provider.findMany({
          where,
          include: {
            user: { select: { avatarUrl: true } },
            category: true,
            services: {
              where: { isActive: true },
              orderBy: { price: 'asc' },
              take: 3,
            },
          },
          orderBy,
          skip,
          take: query.limit,
        }),
      ]);
      total = count;
      providers = rows.map(withProviderAvatar);
    }

    return sendSuccess(res, {
      items: providers,
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.ceil(total / query.limit),
    });
  } catch (error) {
    return next(error);
  }
});

/**
 * Public: Get provider profile by ID
 */
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const provider = await prisma.provider.findFirst({
      where: { id: req.params.id, isVerified: true },
      include: {
        user: { select: { avatarUrl: true } },
        category: true,
        services: { where: { isActive: true }, orderBy: { price: 'asc' } },
        availabilityRules: { where: { isActive: true }, orderBy: { dayOfWeek: 'asc' } },
        reviews: {
          where: { isFlagged: false },
          take: 10,
          orderBy: { createdAt: 'desc' },
          include: {
            customer: { select: { id: true, name: true, avatarUrl: true } },
          },
        },
      },
    });

    if (!provider) {
      return sendError(res, 'Provider not found', 404, 'NOT_FOUND');
    }

    return sendSuccess(res, withProviderAvatar(provider));
  } catch (error) {
    return next(error);
  }
});

export default router;
