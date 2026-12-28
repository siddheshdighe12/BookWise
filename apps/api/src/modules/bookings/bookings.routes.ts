import crypto from 'crypto';
import {
  acquireProviderBookingLock,
  BOOKING_TRANSACTION_OPTIONS,
  findConflictingBooking,
  isExclusionConflictError,
} from './booking-lock';
import { Router, Request, Response, NextFunction } from 'express';
import { prisma } from '../../config/prisma';
import { requireAuth, requireRole } from '../../middlewares/auth';
import { sendSuccess, sendError } from '../../utils/response';
import {
  CreateBookingSchema,
  HoldSlotSchema,
  CancelBookingSchema,
  RescheduleBookingSchema,
  NotificationType,
} from '@bookwise/shared';
import { createNotification } from '../notifications/notifications.service';
import {
  sendBookingConfirmationEmail,
  sendBookingCancellationEmail,
  sendBookingRescheduledEmail,
} from '../notifications/email.service';
import {
  resolveCancellationActor,
  buildCancellationNotifications,
  attachCancellationActors,
} from './cancellation.utils';
import {
  getIstDateAndMinutes,
  validateSlotWithinProviderSchedule,
} from '../providers/availability.engine';

const router = Router();

function generateUniqueBookingNumber(): string {
  const tsPart = Date.now().toString().slice(-6);
  const randHex = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `BW-${tsPart}-${randHex}`;
}

async function createBookingWithUniqueNumber(tx: any, args: { data: any; include: any }) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const bookingNumber = generateUniqueBookingNumber();
    try {
      return await tx.booking.create({
        ...args,
        data: {
          ...args.data,
          bookingNumber,
        },
      });
    } catch (err: any) {
      const target = err?.meta?.target;
      const isBookingNumberCollision =
        err?.code === 'P2002' &&
        (Array.isArray(target) ? target.includes('bookingNumber') : String(target || '').includes('bookingNumber'));
      if (isBookingNumberCollision && attempt < 2) {
        continue;
      }
      throw err;
    }
  }
  throw new Error('Failed to generate unique booking number');
}

/**
 * Validates provider verification, service activity, service duration,
 * IST same-day boundary, and working hours/exceptions inside an active provider-locked tx.
 */
async function validateProviderServiceAndSchedule(
  tx: any,
  params: {
    providerId: string;
    serviceId: string;
    startTs: Date;
    endTs: Date;
    now: Date;
  }
) {
  const { providerId, serviceId, startTs, endTs, now } = params;

  if (!Number.isFinite(startTs.getTime()) || !Number.isFinite(endTs.getTime())) {
    return { kind: 'error' as const, status: 400, code: 'INVALID_TIME_RANGE', message: 'Invalid appointment start or end timestamp' };
  }

  if (startTs.getTime() >= endTs.getTime()) {
    return { kind: 'error' as const, status: 400, code: 'INVALID_TIME_RANGE', message: 'Slot end time must be after start time' };
  }

  if (startTs.getTime() <= now.getTime()) {
    return { kind: 'error' as const, status: 400, code: 'PAST_TIME', message: 'Cannot book a slot in the past' };
  }

  const startIst = getIstDateAndMinutes(startTs);
  const endIst = getIstDateAndMinutes(endTs);
  if (startIst.date !== endIst.date) {
    return {
      kind: 'error' as const,
      status: 400,
      code: 'CROSS_DAY_SLOT',
      message: 'Appointment slots must start and end on the same IST calendar date',
    };
  }

  const [provider, service, rules, exceptions] = await Promise.all([
    tx.provider.findUnique({ where: { id: providerId } }),
    tx.service.findFirst({
      where: { id: serviceId, providerId, isActive: true },
    }),
    tx.availabilityRule.findMany({
      where: { providerId, isActive: true },
    }),
    tx.availabilityException.findMany({
      where: { providerId, date: startIst.date },
    }),
  ]);

  if (!provider) {
    return { kind: 'error' as const, status: 404, code: 'NOT_FOUND', message: 'Provider not found' };
  }

  if (!provider.isVerified) {
    return {
      kind: 'error' as const,
      status: 403,
      code: 'PROVIDER_NOT_VERIFIED',
      message: 'This provider is pending verification and cannot accept bookings yet',
    };
  }

  if (!service) {
    return { kind: 'error' as const, status: 404, code: 'NOT_FOUND', message: 'Service not found or inactive' };
  }

  const expectedDurationMinutes = Number(service.durationMinutes || 60);
  const expectedDurationMs = expectedDurationMinutes * 60 * 1000;
  if (endTs.getTime() - startTs.getTime() !== expectedDurationMs) {
    return {
      kind: 'error' as const,
      status: 400,
      code: 'INVALID_DURATION',
      message: `Requested slot duration must match the service duration (${expectedDurationMinutes} minutes)`,
    };
  }

  if (!Array.isArray(rules) || !Array.isArray(exceptions)) {
    return {
      kind: 'error' as const,
      status: 500,
      code: 'AVAILABILITY_LOAD_FAILED',
      message: 'Unable to load provider schedule for verification',
    };
  }

  const scheduleCheck = validateSlotWithinProviderSchedule({
    startTs,
    endTs,
    rules,
    exceptions,
  });

  if (!scheduleCheck.valid) {
    return {
      kind: 'error' as const,
      status: 409,
      code: 'SLOT_UNAVAILABLE',
      message: scheduleCheck.reason,
    };
  }

  return { kind: 'ok' as const, provider, service };
}

// =============================================================================
// SLOT HOLD & CONFLICT CHECK (10-minute hold)
// =============================================================================

/**
 * Temporarily hold a time slot for 10 minutes while customer completes address & checkout
 */
router.post('/hold', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const input = HoldSlotSchema.parse(req.body);
    const customerId = req.user!.userId;
    const now = new Date();
    const startTs = new Date(input.startTs);
    const endTs = new Date(input.endTs);

    if (!Number.isFinite(startTs.getTime()) || !Number.isFinite(endTs.getTime()) || startTs >= endTs) {
      return sendError(res, 'Slot end time must be after start time', 400, 'INVALID_TIME_RANGE');
    }

    if (startTs.getTime() <= now.getTime()) {
      return sendError(res, 'Cannot book a slot in the past', 400, 'PAST_TIME');
    }

    if (getIstDateAndMinutes(startTs).date !== getIstDateAndMinutes(endTs).date) {
      return sendError(
        res,
        'Appointment slots must start and end on the same IST calendar date',
        400,
        'CROSS_DAY_SLOT'
      );
    }

    const txResult = await prisma.$transaction(async (tx) => {
      await acquireProviderBookingLock(tx, input.providerId);
      const txNow = new Date();

      const validation = await validateProviderServiceAndSchedule(tx, {
        providerId: input.providerId,
        serviceId: input.serviceId,
        startTs,
        endTs,
        now: txNow,
      });

      if (validation.kind === 'error') {
        return validation;
      }

      const { service } = validation;

      // Reject if slot is booked or held by another customer
      const conflict = await findConflictingBooking(tx, {
        providerId: input.providerId,
        startTs,
        endTs,
        now: txNow,
        excludeHoldCustomerId: customerId,
      });

      if (conflict) {
        return {
          kind: 'error' as const,
          status: 409,
          code: 'SLOT_CONFLICT',
          message: 'This time slot has already been booked or held by another customer',
        };
      }

      // Enforce single active overlapping hold per customer + provider (idempotent on exact match)
      const existingOwnHold = await tx.booking.findFirst({
        where: {
          providerId: input.providerId,
          customerId,
          status: 'pending',
          heldUntil: { gt: txNow },
          startTs: { lt: endTs },
          endTs: { gt: startTs },
        },
        include: {
          service: true,
          provider: {
            select: {
              id: true,
              businessName: true,
              address: true,
              city: true,
              hourlyRate: true,
            },
          },
        },
      });

      if (existingOwnHold) {
        const isExactMatch =
          existingOwnHold.serviceId === input.serviceId &&
          new Date(existingOwnHold.startTs).getTime() === startTs.getTime() &&
          new Date(existingOwnHold.endTs).getTime() === endTs.getTime();

        if (isExactMatch) {
          const remainingSeconds = existingOwnHold.heldUntil
            ? Math.max(1, Math.ceil((new Date(existingOwnHold.heldUntil).getTime() - txNow.getTime()) / 1000))
            : 600;
          return {
            kind: 'ok' as const,
            statusCode: 200,
            holdBooking: existingOwnHold,
            expiresSeconds: remainingSeconds,
            reused: true,
          };
        }

        return {
          kind: 'error' as const,
          status: 409,
          code: 'DUPLICATE_HOLD',
          message: 'You already have an active slot hold overlapping this time for this provider',
        };
      }

      const heldUntil = new Date(txNow.getTime() + 10 * 60 * 1000);

      const holdBooking = await createBookingWithUniqueNumber(tx, {
        data: {
          customerId,
          providerId: input.providerId,
          serviceId: input.serviceId,
          status: 'pending',
          startTs,
          endTs,
          totalAmount: service.price,
          customerAddress: 'Pending checkout address',
          heldUntil,
        },
        include: {
          service: true,
          provider: {
            select: {
              id: true,
              businessName: true,
              address: true,
              city: true,
              hourlyRate: true,
            },
          },
        },
      });

      return { kind: 'ok' as const, statusCode: 201, holdBooking, expiresSeconds: 600, reused: false };
    }, BOOKING_TRANSACTION_OPTIONS);

    if (txResult.kind === 'error') {
      return sendError(res, txResult.message, txResult.status, txResult.code);
    }

    const { holdBooking, expiresSeconds, reused, statusCode } = txResult;
    return sendSuccess(
      res,
      {
        holdId: holdBooking.id,
        bookingNumber: holdBooking.bookingNumber,
        heldUntil: holdBooking.heldUntil,
        expiresSeconds,
        reused,
        booking: holdBooking,
      },
      statusCode
    );
  } catch (error: any) {
    if (isExclusionConflictError(error)) {
      return sendError(res, 'This time slot has already been booked', 409, 'SLOT_CONFLICT');
    }
    return next(error);
  }
});

// =============================================================================
// CREATE / CONFIRM BOOKING
// =============================================================================

/**
 * Confirm and finalize a booking with delivery address and optional notes
 */
router.post('/', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const input = CreateBookingSchema.parse(req.body);
    const customerId = req.user!.userId;
    const now = new Date();
    const startTs = new Date(input.startTs);
    const endTs = new Date(input.endTs);

    if (!Number.isFinite(startTs.getTime()) || !Number.isFinite(endTs.getTime()) || startTs >= endTs) {
      return sendError(res, 'Slot end time must be after start time', 400, 'INVALID_TIME_RANGE');
    }

    if (getIstDateAndMinutes(startTs).date !== getIstDateAndMinutes(endTs).date) {
      return sendError(
        res,
        'Appointment slots must start and end on the same IST calendar date',
        400,
        'CROSS_DAY_SLOT'
      );
    }

    // If slotHoldId is provided, atomically convert existing pending hold to confirmed
    if (input.slotHoldId) {
      const holdLookup = await prisma.booking.findUnique({
        where: { id: input.slotHoldId },
        select: { id: true, providerId: true, customerId: true },
      });

      if (!holdLookup || holdLookup.customerId !== customerId) {
        return sendError(
          res,
          'Slot hold expired or not found. Please select a new slot.',
          404,
          'HOLD_NOT_FOUND'
        );
      }

      const txResult = await prisma.$transaction(async (tx) => {
        await acquireProviderBookingLock(tx, holdLookup.providerId);
        const txNow = new Date();

        const existingHold = await tx.booking.findUnique({
          where: { id: input.slotHoldId },
        });

        if (!existingHold || existingHold.customerId !== customerId) {
          return {
            kind: 'error' as const,
            status: 404,
            code: 'HOLD_NOT_FOUND',
            message: 'Slot hold expired or not found. Please select a new slot.',
          };
        }

        if (existingHold.status === 'expired') {
          return {
            kind: 'error' as const,
            status: 410,
            code: 'HOLD_EXPIRED',
            message: 'Your 10-minute slot hold has expired. Please choose a slot again.',
          };
        }

        if (existingHold.status === 'cancelled') {
          return {
            kind: 'error' as const,
            status: 409,
            code: 'BOOKING_CANCELLED',
            message: 'This booking hold has already been cancelled.',
          };
        }

        if (existingHold.status !== 'pending') {
          return {
            kind: 'error' as const,
            status: 409,
            code: 'SLOT_CONFLICT',
            message: 'This slot hold has already been confirmed.',
          };
        }

        if (existingHold.heldUntil && existingHold.heldUntil.getTime() <= txNow.getTime()) {
          await tx.booking.updateMany({
            where: { id: existingHold.id, status: 'pending' },
            data: { status: 'expired' },
          });
          return {
            kind: 'error' as const,
            status: 410,
            code: 'HOLD_EXPIRED',
            message: 'Your 10-minute slot hold has expired. Please choose a slot again.',
          };
        }

        const holdMatchesRequest =
          existingHold.providerId === input.providerId &&
          existingHold.serviceId === input.serviceId &&
          new Date(existingHold.startTs).getTime() === startTs.getTime() &&
          new Date(existingHold.endTs).getTime() === endTs.getTime();

        if (!holdMatchesRequest) {
          return {
            kind: 'error' as const,
            status: 400,
            code: 'HOLD_MISMATCH',
            message: 'Submitted booking details do not match the reserved slot hold.',
          };
        }

        const validation = await validateProviderServiceAndSchedule(tx, {
          providerId: existingHold.providerId,
          serviceId: existingHold.serviceId,
          startTs: new Date(existingHold.startTs),
          endTs: new Date(existingHold.endTs),
          now: txNow,
        });

        if (validation.kind === 'error') {
          return validation;
        }

        const conflict = await findConflictingBooking(tx, {
          providerId: existingHold.providerId,
          startTs: existingHold.startTs,
          endTs: existingHold.endTs,
          now: txNow,
          excludeBookingId: existingHold.id,
        });

        if (conflict) {
          return {
            kind: 'error' as const,
            status: 409,
            code: 'SLOT_CONFLICT',
            message: 'This time slot has already been booked or held by another customer.',
          };
        }

        const confirmedBooking = await tx.booking.update({
          where: { id: existingHold.id },
          data: {
            customerAddress: input.customerAddress,
            notes: input.notes,
            status: 'confirmed',
            heldUntil: null,
          },
          include: {
            service: true,
            provider: {
              select: {
                id: true,
                userId: true,
                businessName: true,
                address: true,
                city: true,
                ratingAverage: true,
                user: {
                  select: { id: true, email: true, name: true },
                },
              },
            },
            customer: {
              select: { id: true, name: true, phone: true, email: true },
            },
          },
        });

        return { kind: 'ok' as const, confirmedBooking };
      }, BOOKING_TRANSACTION_OPTIONS);

      if (txResult.kind === 'error') {
        return sendError(res, txResult.message, txResult.status, txResult.code);
      }

      const { confirmedBooking } = txResult;

      // Notify & email parties strictly outside DB lock
      createNotification({
        userId: confirmedBooking.provider.userId,
        type: NotificationType.BOOKING_CREATED,
        title: 'New Booking Confirmed',
        message: `Booking #${confirmedBooking.bookingNumber} for ${confirmedBooking.service.title} by ${confirmedBooking.customer.name}`,
        link: `/bookings/${confirmedBooking.id}`,
      }).catch((e) => console.error('[Notification] Error creating provider notification:', e));

      createNotification({
        userId: confirmedBooking.customerId,
        type: NotificationType.BOOKING_CONFIRMED,
        title: 'Booking Confirmed!',
        message: `Your appointment for ${confirmedBooking.service.title} is confirmed`,
        link: `/bookings/${confirmedBooking.id}`,
      }).catch((e) => console.error('[Notification] Error creating customer notification:', e));

      sendBookingConfirmationEmail({
        toEmail: confirmedBooking.customer.email,
        customerName: confirmedBooking.customer.name,
        bookingNumber: confirmedBooking.bookingNumber,
        serviceTitle: confirmedBooking.service.title,
        providerName: confirmedBooking.provider.businessName,
        startTs: confirmedBooking.startTs,
        endTs: confirmedBooking.endTs,
        customerAddress: confirmedBooking.customerAddress,
        totalAmount: Number(confirmedBooking.totalAmount),
        bookingId: confirmedBooking.id,
        isPaid: false,
      }).catch((e) => console.error('[Email] Error sending confirmation email:', e));

      return sendSuccess(res, confirmedBooking);
    }

    // Direct booking creation without prior hold
    if (startTs.getTime() <= now.getTime()) {
      return sendError(res, 'Cannot book a slot in the past', 400, 'PAST_TIME');
    }

    const directResult = await prisma.$transaction(async (tx) => {
      await acquireProviderBookingLock(tx, input.providerId);
      const txNow = new Date();

      const validation = await validateProviderServiceAndSchedule(tx, {
        providerId: input.providerId,
        serviceId: input.serviceId,
        startTs,
        endTs,
        now: txNow,
      });

      if (validation.kind === 'error') {
        return validation;
      }

      const { service } = validation;

      // Expire any redundant overlapping pending hold owned by this same customer before checking conflicts
      await tx.booking.updateMany({
        where: {
          providerId: input.providerId,
          customerId,
          status: 'pending',
          heldUntil: { gt: txNow },
          startTs: { lt: endTs },
          endTs: { gt: startTs },
        },
        data: { status: 'expired' },
      });

      const conflict = await findConflictingBooking(tx, {
        providerId: input.providerId,
        startTs,
        endTs,
        now: txNow,
      });

      if (conflict) {
        return {
          kind: 'error' as const,
          status: 409,
          code: 'SLOT_CONFLICT',
          message: 'This time slot has already been booked',
        };
      }

      const newBooking = await createBookingWithUniqueNumber(tx, {
        data: {
          customerId,
          providerId: input.providerId,
          serviceId: input.serviceId,
          status: 'confirmed',
          startTs,
          endTs,
          totalAmount: service.price,
          customerAddress: input.customerAddress,
          notes: input.notes,
        },
        include: {
          service: true,
          provider: {
            select: {
              id: true,
              userId: true,
              businessName: true,
              address: true,
              city: true,
              ratingAverage: true,
              user: {
                select: { id: true, email: true, name: true },
              },
            },
          },
          customer: {
            select: { id: true, name: true, phone: true, email: true },
          },
        },
      });

      return { kind: 'ok' as const, newBooking };
    }, BOOKING_TRANSACTION_OPTIONS);

    if (directResult.kind === 'error') {
      return sendError(res, directResult.message, directResult.status, directResult.code);
    }

    const { newBooking } = directResult;

    // Notify & email parties strictly outside DB lock
    createNotification({
      userId: newBooking.provider.userId,
      type: NotificationType.BOOKING_CREATED,
      title: 'New Booking Confirmed',
      message: `Booking #${newBooking.bookingNumber} for ${newBooking.service.title} by ${newBooking.customer.name}`,
      link: `/bookings/${newBooking.id}`,
    }).catch((e) => console.error('[Notification] Error creating provider notification:', e));

    createNotification({
      userId: newBooking.customerId,
      type: NotificationType.BOOKING_CONFIRMED,
      title: 'Booking Confirmed!',
      message: `Your appointment for ${newBooking.service.title} is confirmed`,
      link: `/bookings/${newBooking.id}`,
    }).catch((e) => console.error('[Notification] Error creating customer notification:', e));

    sendBookingConfirmationEmail({
      toEmail: newBooking.customer.email,
      customerName: newBooking.customer.name,
      bookingNumber: newBooking.bookingNumber,
      serviceTitle: newBooking.service.title,
      providerName: newBooking.provider.businessName,
      startTs: newBooking.startTs,
      endTs: newBooking.endTs,
      customerAddress: newBooking.customerAddress,
      totalAmount: Number(newBooking.totalAmount),
      bookingId: newBooking.id,
      isPaid: false,
    }).catch((e) => console.error('[Email] Error sending confirmation email:', e));

    return sendSuccess(res, newBooking, 201);
  } catch (error: any) {
    if (isExclusionConflictError(error)) {
      return sendError(res, 'This time slot has already been booked by another customer', 409, 'SLOT_CONFLICT');
    }
    return next(error);
  }
});

// =============================================================================
// GET USER BOOKINGS
// =============================================================================

/**
 * Retrieve current user's bookings (Customer bookings or Provider assigned jobs)
 */
router.get('/my', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const isProvider = req.user?.role === 'PROVIDER';
    const where = isProvider
      ? { provider: { userId: req.user?.userId } }
      : { customerId: req.user?.userId };

    const bookings = await prisma.booking.findMany({
      where: {
        ...where,
        status: { not: 'expired' },
      },
      orderBy: { startTs: 'desc' },
      include: {
        service: true,
        provider: { select: { id: true, businessName: true, address: true, city: true, ratingAverage: true } },
        customer: { select: { id: true, name: true, phone: true, email: true } },
        payment: true,
        review: true,
      },
    });

    const enrichedBookings = await attachCancellationActors(bookings);
    return sendSuccess(res, enrichedBookings);
  } catch (error) {
    return next(error);
  }
});

/**
 * Get single booking detail by ID
 */
router.get('/:id', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const booking = await prisma.booking.findUnique({
      where: { id: req.params.id },
      include: {
        service: true,
        provider: {
          select: {
            id: true,
            userId: true,
            businessName: true,
            address: true,
            city: true,
            latitude: true,
            longitude: true,
            ratingAverage: true,
          },
        },
        customer: {
          select: { id: true, name: true, phone: true, email: true },
        },
        payment: true,
        review: true,
      },
    });

    if (!booking) {
      return sendError(res, 'Booking not found', 404, 'NOT_FOUND');
    }

    const userId = req.user!.userId;
    const isAuthorized =
      booking.customerId === userId ||
      booking.provider.userId === userId ||
      req.user!.role === 'ADMIN';

    if (!isAuthorized) {
      return sendError(res, 'Access denied', 403, 'FORBIDDEN');
    }

    const [enrichedBooking] = await attachCancellationActors([booking]);
    return sendSuccess(res, enrichedBooking);
  } catch (error) {
    return next(error);
  }
});

// =============================================================================
// CANCELLATION & RESCHEDULING
// =============================================================================

/**
 * Cancel a booking with reason (serialized under provider advisory lock)
 */
router.post('/:id/cancel', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { reason } = CancelBookingSchema.parse(req.body);
    const trimmedReason = reason.trim();
    if (trimmedReason.length < 5) {
      return sendError(res, 'Please provide a reason for cancellation (at least 5 characters)', 400, 'VALIDATION_ERROR');
    }

    const userId = req.user!.userId;
    const userRole = req.user!.role;

    const bookingLookup = await prisma.booking.findUnique({
      where: { id: req.params.id },
      select: { id: true, providerId: true },
    });

    if (!bookingLookup) {
      return sendError(res, 'Booking not found', 404, 'NOT_FOUND');
    }

    const txResult = await prisma.$transaction(async (tx) => {
      await acquireProviderBookingLock(tx, bookingLookup.providerId);

      const booking = await tx.booking.findUnique({
        where: { id: req.params.id },
        include: {
          customer: true,
          provider: {
            include: {
              user: true,
            },
          },
          service: true,
          payment: true,
        },
      });

      if (!booking) {
        return { kind: 'error' as const, status: 404, code: 'NOT_FOUND', message: 'Booking not found' };
      }

      const actor = resolveCancellationActor({
        userId,
        userRole,
        booking,
      });

      if (!actor.isAuthorized || !actor.actorRole || !actor.actorName) {
        return {
          kind: 'error' as const,
          status: 403,
          code: 'FORBIDDEN',
          message: 'Unauthorized to cancel this booking',
        };
      }

      if (!['pending', 'confirmed'].includes(booking.status)) {
        return {
          kind: 'error' as const,
          status: 400,
          code: 'CANNOT_CANCEL',
          message: `Cannot cancel a booking that is already ${booking.status}`,
        };
      }

      const cancelledAt = new Date();
      const updateResult = await tx.booking.updateMany({
        where: {
          id: booking.id,
          status: { in: ['pending', 'confirmed'] },
        },
        data: {
          status: 'cancelled',
          cancellationReason: trimmedReason,
          cancelledAt,
        },
      });

      if (updateResult.count === 0) {
        return {
          kind: 'error' as const,
          status: 400,
          code: 'CANNOT_CANCEL',
          message: 'Cannot cancel a booking that has already been cancelled or updated',
        };
      }

      if (typeof tx.auditLog?.create === 'function') {
        try {
          await tx.auditLog.create({
            data: {
              adminId: actor.actorRole === 'ADMIN' ? userId : null,
              action: 'BOOKING_CANCELLED',
              entityType: 'Booking',
              entityId: booking.id,
              details: {
                bookingNumber: booking.bookingNumber,
                cancelledByUserId: userId,
                cancelledByRole: actor.actorRole,
                cancelledByName: actor.actorName,
                previousStatus: booking.status,
                newStatus: 'cancelled',
                cancellationReason: trimmedReason,
                cancelledAt: cancelledAt.toISOString(),
              },
              ipAddress: req.ip || null,
            },
          });
        } catch (auditErr) {
          console.error('[AuditLog] Failed to record booking cancellation audit entry:', auditErr);
        }
      }

      return { kind: 'ok' as const, booking, actor, cancelledAt };
    }, BOOKING_TRANSACTION_OPTIONS);

    if (txResult.kind === 'error') {
      return sendError(res, txResult.message, txResult.status, txResult.code);
    }

    const { booking, actor, cancelledAt } = txResult;

    const notifications = buildCancellationNotifications({
      actorRole: actor.actorRole!,
      actorName: actor.actorName!,
      bookingId: booking.id,
      bookingNumber: booking.bookingNumber,
      serviceTitle: booking.service.title,
      customerId: booking.customerId,
      customerName: booking.customer.name,
      providerUserId: booking.provider.userId,
      providerName: booking.provider.businessName,
      reason: trimmedReason,
    });

    await Promise.allSettled(
      notifications.map((n) =>
        createNotification(n).catch((e) =>
          console.error('[Notification] Cancel notification error:', e)
        )
      )
    );

    const customerPaymentCompleted = booking.payment?.status === 'completed';

    if (booking.customer?.email) {
      sendBookingCancellationEmail({
        toEmail: booking.customer.email,
        recipientName: booking.customer.name,
        bookingNumber: booking.bookingNumber,
        serviceTitle: booking.service.title,
        reason: trimmedReason,
        refundAmount: customerPaymentCompleted ? Number(booking.totalAmount) : undefined,
        refundConfirmed: false,
        cancelledByRole: actor.actorRole,
        actorName: actor.actorName,
      }).catch((e) => console.error('[Email] Cancel customer email error:', e));
    }

    if (
      (actor.actorRole === 'CUSTOMER' || actor.actorRole === 'ADMIN') &&
      booking.provider.user?.email &&
      booking.provider.userId !== booking.customerId
    ) {
      sendBookingCancellationEmail({
        toEmail: booking.provider.user.email,
        recipientName: booking.provider.businessName,
        bookingNumber: booking.bookingNumber,
        serviceTitle: booking.service.title,
        reason: trimmedReason,
        cancelledByRole: actor.actorRole,
        actorName: actor.actorName,
      }).catch((e) => console.error('[Email] Cancel provider email error:', e));
    }

    return sendSuccess(res, {
      id: booking.id,
      bookingNumber: booking.bookingNumber,
      customerId: booking.customerId,
      providerId: booking.providerId,
      serviceId: booking.serviceId,
      status: 'cancelled',
      startTs: booking.startTs,
      endTs: booking.endTs,
      totalAmount: booking.totalAmount,
      customerAddress: booking.customerAddress,
      notes: booking.notes,
      cancellationReason: trimmedReason,
      cancelledAt,
      heldUntil: booking.heldUntil ?? null,
      createdAt: booking.createdAt,
      updatedAt: cancelledAt,
      cancelledByRole: actor.actorRole,
      cancelledByName: actor.actorName,
    });
  } catch (error) {
    return next(error);
  }
});

/**
 * Reschedule a booking to a new time slot (serialized under provider advisory lock)
 */
router.post('/:id/reschedule', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const input = RescheduleBookingSchema.parse(req.body);
    const userId = req.user!.userId;
    const newStartTs = new Date(input.newStartTs);
    const newEndTs = new Date(input.newEndTs);
    const now = new Date();

    if (!Number.isFinite(newStartTs.getTime()) || !Number.isFinite(newEndTs.getTime())) {
      return sendError(res, 'Invalid appointment start or end timestamp', 400, 'INVALID_TIME_RANGE');
    }

    if (newStartTs.getTime() >= newEndTs.getTime()) {
      return sendError(res, 'Slot end time must be after start time', 400, 'INVALID_TIME_RANGE');
    }

    if (newStartTs.getTime() <= now.getTime()) {
      return sendError(res, 'Cannot reschedule to a time slot in the past', 400, 'PAST_TIME');
    }

    const startIst = getIstDateAndMinutes(newStartTs);
    const endIst = getIstDateAndMinutes(newEndTs);
    if (startIst.date !== endIst.date) {
      return sendError(
        res,
        'Rescheduled appointment must start and end on the same IST calendar date',
        400,
        'CROSS_DAY_SLOT'
      );
    }

    const bookingLookup = await prisma.booking.findUnique({
      where: { id: req.params.id },
      select: { id: true, providerId: true },
    });

    if (!bookingLookup) {
      return sendError(res, 'Booking not found', 404, 'NOT_FOUND');
    }

    const txResult = await prisma.$transaction(async (tx) => {
      await acquireProviderBookingLock(tx, bookingLookup.providerId);
      const txNow = new Date();

      const booking = await tx.booking.findUnique({
        where: { id: req.params.id },
        include: {
          customer: true,
          provider: {
            include: {
              user: true,
            },
          },
          service: true,
        },
      });

      if (!booking) {
        return { kind: 'error' as const, status: 404, code: 'NOT_FOUND', message: 'Booking not found' };
      }

      const isCustomerOwner = booking.customerId === userId;
      const isProviderOwner = req.user!.role === 'PROVIDER' && booking.provider?.userId === userId;
      const isAdmin = req.user!.role === 'ADMIN';

      if (!isCustomerOwner && !isProviderOwner && !isAdmin) {
        return {
          kind: 'error' as const,
          status: 403,
          code: 'FORBIDDEN',
          message: 'You are not authorized to reschedule this booking',
        };
      }

      const actorRole: 'CUSTOMER' | 'PROVIDER' | 'ADMIN' = isAdmin
        ? 'ADMIN'
        : isProviderOwner
        ? 'PROVIDER'
        : 'CUSTOMER';

      if (!['pending', 'confirmed'].includes(booking.status)) {
        return {
          kind: 'error' as const,
          status: 400,
          code: 'CANNOT_RESCHEDULE',
          message: `Cannot reschedule a ${booking.status} booking`,
        };
      }

      if (!booking.provider?.isVerified) {
        return {
          kind: 'error' as const,
          status: 403,
          code: 'PROVIDER_NOT_VERIFIED',
          message: 'This provider is pending verification and cannot reschedule bookings',
        };
      }

      if (!booking.service || booking.service.isActive === false) {
        return {
          kind: 'error' as const,
          status: 404,
          code: 'SERVICE_UNAVAILABLE',
          message: 'Selected service is no longer active',
        };
      }

      const expectedDurationMinutes = Number(booking.service.durationMinutes || 60);
      const expectedDurationMs = expectedDurationMinutes * 60 * 1000;
      if (newEndTs.getTime() - newStartTs.getTime() !== expectedDurationMs) {
        return {
          kind: 'error' as const,
          status: 400,
          code: 'INVALID_DURATION',
          message: `Rescheduled slot duration must match the service duration (${expectedDurationMinutes} minutes)`,
        };
      }

      if (booking.status === 'pending' && booking.heldUntil && booking.heldUntil.getTime() <= txNow.getTime()) {
        await tx.booking.updateMany({
          where: { id: booking.id, status: 'pending' },
          data: { status: 'expired' },
        });
        return {
          kind: 'error' as const,
          status: 410,
          code: 'HOLD_EXPIRED',
          message: 'Cannot reschedule an expired slot hold. Please create a new booking.',
        };
      }

      if (newStartTs.getTime() <= txNow.getTime()) {
        return {
          kind: 'error' as const,
          status: 400,
          code: 'PAST_TIME',
          message: 'Cannot reschedule to a time slot in the past',
        };
      }

      // Strictly validate requested slot against provider working hours & date exceptions in Asia/Kolkata
      const [rules, exceptions] = await Promise.all([
        tx.availabilityRule.findMany({
          where: { providerId: booking.providerId, isActive: true },
        }),
        tx.availabilityException.findMany({
          where: { providerId: booking.providerId, date: startIst.date },
        }),
      ]);

      if (!Array.isArray(rules) || !Array.isArray(exceptions)) {
        return {
          kind: 'error' as const,
          status: 500,
          code: 'AVAILABILITY_LOAD_FAILED',
          message: 'Unable to load provider schedule for verification',
        };
      }

      const scheduleCheck = validateSlotWithinProviderSchedule({
        startTs: newStartTs,
        endTs: newEndTs,
        rules,
        exceptions,
      });

      if (!scheduleCheck.valid) {
        return {
          kind: 'error' as const,
          status: 409,
          code: 'SLOT_UNAVAILABLE',
          message: scheduleCheck.reason,
        };
      }

      // Never exclude same-customer active holds; overlapping active holds by any user must conflict cleanly
      const conflict = await findConflictingBooking(tx, {
        providerId: booking.providerId,
        startTs: newStartTs,
        endTs: newEndTs,
        now: txNow,
        excludeBookingId: booking.id,
      });

      if (conflict) {
        return {
          kind: 'error' as const,
          status: 409,
          code: 'SLOT_CONFLICT',
          message: 'The requested new slot is not available',
        };
      }

      const rescheduleTag =
        actorRole === 'PROVIDER'
          ? '[Rescheduled by Provider]'
          : actorRole === 'ADMIN'
          ? '[Rescheduled by Admin]'
          : '[Rescheduled]';

      const updatedNotes = input.reason
        ? [booking.notes, `${rescheduleTag}: ${input.reason}`].filter(Boolean).join('\n')
        : booking.notes;

      const rescheduled = await tx.booking.update({
        where: { id: booking.id },
        data: {
          startTs: newStartTs,
          endTs: newEndTs,
          notes: updatedNotes,
        },
      });

      return { kind: 'ok' as const, booking, rescheduled, actorRole };
    }, BOOKING_TRANSACTION_OPTIONS);

    if (txResult.kind === 'error') {
      return sendError(res, txResult.message, txResult.status, txResult.code);
    }

    const { booking, rescheduled, actorRole } = txResult;
    const istTimeLabel = newStartTs.toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      dateStyle: 'medium',
      timeStyle: 'short',
    });

    // Notify parties strictly outside DB lock with accurate actor attribution
    if (actorRole === 'PROVIDER') {
      createNotification({
        userId: booking.customerId,
        type: NotificationType.BOOKING_CONFIRMED,
        title: 'Booking Rescheduled by Provider',
        message: `${booking.provider.businessName} rescheduled booking #${booking.bookingNumber} (${booking.service.title}) to ${istTimeLabel}`,
        link: `/bookings/${booking.id}`,
      }).catch((e) => console.error('[Notification] Reschedule customer error:', e));
    } else if (actorRole === 'ADMIN') {
      createNotification({
        userId: booking.customerId,
        type: NotificationType.BOOKING_CONFIRMED,
        title: 'Booking Rescheduled by Admin',
        message: `Your booking #${booking.bookingNumber} (${booking.service.title}) has been moved to ${istTimeLabel}`,
        link: `/bookings/${booking.id}`,
      }).catch((e) => console.error('[Notification] Reschedule customer error:', e));

      createNotification({
        userId: booking.provider.userId,
        type: NotificationType.BOOKING_CONFIRMED,
        title: 'Booking Rescheduled by Admin',
        message: `Booking #${booking.bookingNumber} (${booking.service.title}) rescheduled to ${istTimeLabel}`,
        link: `/bookings/${booking.id}`,
      }).catch((e) => console.error('[Notification] Reschedule provider error:', e));
    } else {
      createNotification({
        userId: booking.customerId,
        type: NotificationType.BOOKING_CONFIRMED,
        title: 'Booking Rescheduled',
        message: `Your booking #${booking.bookingNumber} (${booking.service.title}) has been moved to ${istTimeLabel}`,
        link: `/bookings/${booking.id}`,
      }).catch((e) => console.error('[Notification] Reschedule customer error:', e));

      createNotification({
        userId: booking.provider.userId,
        type: NotificationType.BOOKING_CONFIRMED,
        title: 'Booking Rescheduled by Customer',
        message: `Booking #${booking.bookingNumber} (${booking.service.title}) rescheduled to ${istTimeLabel}`,
        link: `/bookings/${booking.id}`,
      }).catch((e) => console.error('[Notification] Reschedule provider error:', e));
    }

    if (booking.customer?.email) {
      sendBookingRescheduledEmail({
        toEmail: booking.customer.email,
        recipientName: booking.customer.name,
        bookingNumber: booking.bookingNumber,
        serviceTitle: booking.service.title,
        oldStartTs: booking.startTs,
        newStartTs,
        providerName: booking.provider.businessName,
        bookingId: booking.id,
      }).catch((e) => console.error('[Email] Reschedule customer email error:', e));
    }

    return sendSuccess(res, rescheduled);
  } catch (error: any) {
    if (isExclusionConflictError(error)) {
      return sendError(res, 'The requested new time slot has already been booked', 409, 'SLOT_CONFLICT');
    }
    return next(error);
  }
});

// =============================================================================
// PROVIDER BOOKING LIFECYCLE TRANSITIONS (Accept / Start / Complete)
// =============================================================================

/**
 * Provider: Accept a pending booking -> confirmed (serialized under provider advisory lock)
 */
router.post('/:id/accept', requireAuth, requireRole('PROVIDER', 'ADMIN'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const bookingLookup = await prisma.booking.findUnique({
      where: { id: req.params.id },
      select: { id: true, providerId: true },
    });

    if (!bookingLookup) {
      return sendError(res, 'Booking not found', 404, 'NOT_FOUND');
    }

    const txResult = await prisma.$transaction(async (tx) => {
      await acquireProviderBookingLock(tx, bookingLookup.providerId);
      const txNow = new Date();

      const booking = await tx.booking.findUnique({
        where: { id: req.params.id },
        include: {
          provider: { select: { id: true, userId: true, businessName: true } },
          service: { select: { title: true } },
        },
      });

      if (!booking) {
        return { kind: 'error' as const, status: 404, code: 'NOT_FOUND', message: 'Booking not found' };
      }

      if (booking.provider.userId !== req.user!.userId && req.user!.role !== 'ADMIN') {
        return {
          kind: 'error' as const,
          status: 403,
          code: 'FORBIDDEN',
          message: 'Unauthorized to manage another provider booking',
        };
      }

      if (booking.status !== 'pending') {
        return {
          kind: 'error' as const,
          status: 400,
          code: 'INVALID_STATUS_TRANSITION',
          message: `Only pending bookings can be accepted (current: ${booking.status})`,
        };
      }

      if (booking.heldUntil && booking.heldUntil.getTime() <= txNow.getTime()) {
        await tx.booking.updateMany({
          where: { id: booking.id, status: 'pending' },
          data: { status: 'expired' },
        });
        return {
          kind: 'error' as const,
          status: 410,
          code: 'HOLD_EXPIRED',
          message: 'This pending hold has expired and cannot be accepted.',
        };
      }

      const conflict = await findConflictingBooking(tx, {
        providerId: booking.providerId,
        startTs: booking.startTs,
        endTs: booking.endTs,
        now: txNow,
        excludeBookingId: booking.id,
      });

      if (conflict) {
        return {
          kind: 'error' as const,
          status: 409,
          code: 'SLOT_CONFLICT',
          message: 'Another confirmed or held booking already overlaps this time slot.',
        };
      }

      if (booking.heldUntil || booking.customerAddress === 'Pending checkout address') {
        return {
          kind: 'error' as const,
          status: 409,
          code: 'HOLD_PENDING_CHECKOUT',
          message: 'Cannot accept an unconfirmed checkout slot hold before customer confirmation.',
        };
      }

      if (booking.startTs && new Date(booking.startTs).getTime() <= txNow.getTime()) {
        return {
          kind: 'error' as const,
          status: 400,
          code: 'PAST_TIME',
          message: 'Cannot accept a booking whose appointment start time has already passed.',
        };
      }

      const updated = await tx.booking.update({
        where: { id: booking.id },
        data: { status: 'confirmed', heldUntil: null },
      });

      return { kind: 'ok' as const, booking, updated };
    }, BOOKING_TRANSACTION_OPTIONS);

    if (txResult.kind === 'error') {
      return sendError(res, txResult.message, txResult.status, txResult.code);
    }

    const { booking, updated } = txResult;

    createNotification({
      userId: booking.customerId,
      type: NotificationType.BOOKING_CONFIRMED,
      title: 'Booking Confirmed!',
      message: `${booking.provider.businessName} confirmed your appointment #${booking.bookingNumber} (${booking.service.title}).`,
      link: `/bookings/${booking.id}`,
    }).catch((e) => console.error('[Notification] Accept booking error:', e));

    return sendSuccess(res, updated);
  } catch (error: any) {
    if (isExclusionConflictError(error)) {
      return sendError(res, 'Another booking overlaps this time slot', 409, 'SLOT_CONFLICT');
    }
    return next(error);
  }
});

/**
 * Provider: Mark confirmed booking as in_progress (atomic under provider lock)
 */
router.post('/:id/start', requireAuth, requireRole('PROVIDER', 'ADMIN'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const bookingLookup = await prisma.booking.findUnique({
      where: { id: req.params.id },
      select: { id: true, providerId: true },
    });

    if (!bookingLookup) {
      return sendError(res, 'Booking not found', 404, 'NOT_FOUND');
    }

    const txResult = await prisma.$transaction(async (tx) => {
      await acquireProviderBookingLock(tx, bookingLookup.providerId);

      const booking = await tx.booking.findUnique({
        where: { id: req.params.id },
        include: {
          provider: { select: { id: true, userId: true, businessName: true } },
        },
      });

      if (!booking) {
        return { kind: 'error' as const, status: 404, code: 'NOT_FOUND', message: 'Booking not found' };
      }

      if (booking.provider.userId !== req.user!.userId && req.user!.role !== 'ADMIN') {
        return {
          kind: 'error' as const,
          status: 403,
          code: 'FORBIDDEN',
          message: 'Unauthorized to manage another provider booking',
        };
      }

      if (booking.status !== 'confirmed') {
        return {
          kind: 'error' as const,
          status: 400,
          code: 'INVALID_STATUS_TRANSITION',
          message: `Only confirmed bookings can be started (current: ${booking.status})`,
        };
      }

      const updated = await tx.booking.update({
        where: { id: booking.id },
        data: { status: 'in_progress' },
      });

      return { kind: 'ok' as const, updated };
    }, BOOKING_TRANSACTION_OPTIONS);

    if (txResult.kind === 'error') {
      return sendError(res, txResult.message, txResult.status, txResult.code);
    }

    return sendSuccess(res, txResult.updated);
  } catch (error) {
    return next(error);
  }
});

/**
 * Provider: Mark confirmed or in_progress booking as completed (atomic under provider lock)
 */
router.post('/:id/complete', requireAuth, requireRole('PROVIDER', 'ADMIN'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const bookingLookup = await prisma.booking.findUnique({
      where: { id: req.params.id },
      select: { id: true, providerId: true },
    });

    if (!bookingLookup) {
      return sendError(res, 'Booking not found', 404, 'NOT_FOUND');
    }

    const txResult = await prisma.$transaction(async (tx) => {
      await acquireProviderBookingLock(tx, bookingLookup.providerId);

      const booking = await tx.booking.findUnique({
        where: { id: req.params.id },
        include: {
          provider: { select: { id: true, userId: true, businessName: true } },
          service: { select: { title: true } },
        },
      });

      if (!booking) {
        return { kind: 'error' as const, status: 404, code: 'NOT_FOUND', message: 'Booking not found' };
      }

      if (booking.provider.userId !== req.user!.userId && req.user!.role !== 'ADMIN') {
        return {
          kind: 'error' as const,
          status: 403,
          code: 'FORBIDDEN',
          message: 'Unauthorized to manage another provider booking',
        };
      }

      if (!['confirmed', 'in_progress'].includes(booking.status)) {
        return {
          kind: 'error' as const,
          status: 400,
          code: 'INVALID_STATUS_TRANSITION',
          message: `Cannot complete a booking with status ${booking.status}`,
        };
      }

      const updated = await tx.booking.update({
        where: { id: booking.id },
        data: { status: 'completed' },
      });

      return { kind: 'ok' as const, booking, updated };
    }, BOOKING_TRANSACTION_OPTIONS);

    if (txResult.kind === 'error') {
      return sendError(res, txResult.message, txResult.status, txResult.code);
    }

    const { booking, updated } = txResult;

    createNotification({
      userId: booking.customerId,
      type: NotificationType.BOOKING_CONFIRMED,
      title: 'Service Completed',
      message: `${booking.provider.businessName} marked booking #${booking.bookingNumber} (${booking.service.title}) as completed.`,
      link: `/bookings/${booking.id}`,
    }).catch((e) => console.error('[Notification] Complete booking error:', e));

    return sendSuccess(res, updated);
  } catch (error) {
    return next(error);
  }
});

export default router;
