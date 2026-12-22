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

const router = Router();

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

    if (startTs >= endTs) {
      return sendError(res, 'Slot end time must be after start time', 400, 'INVALID_TIME_RANGE');
    }

    if (startTs.getTime() < now.getTime()) {
      return sendError(res, 'Cannot book a slot in the past', 400, 'PAST_TIME');
    }

    // Verify provider and service exist
    const [provider, service] = await Promise.all([
      prisma.provider.findUnique({ where: { id: input.providerId } }),
      prisma.service.findFirst({
        where: { id: input.serviceId, providerId: input.providerId, isActive: true },
      }),
    ]);

    if (!provider) {
      return sendError(res, 'Provider not found', 404, 'NOT_FOUND');
    }
    if (!service) {
      return sendError(res, 'Service not found or inactive', 404, 'NOT_FOUND');
    }

    // Check for conflicting confirmed bookings or active holds by other customers
    const conflict = await prisma.booking.findFirst({
      where: {
        providerId: input.providerId,
        startTs: { lt: endTs },
        endTs: { gt: startTs },
        OR: [
          { status: { in: ['confirmed', 'in_progress'] } },
          {
            status: 'pending',
            heldUntil: { gt: now },
            customerId: { not: customerId },
          },
        ],
      },
    });

    if (conflict) {
      return sendError(
        res,
        'This time slot has already been booked or held by another customer',
        409,
        'SLOT_CONFLICT'
      );
    }

    // 10-minute hold expiration
    const heldUntil = new Date(now.getTime() + 10 * 60 * 1000);
    const bookingNumber = `BW-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 900 + 100)}`;

    // Create pending hold booking
    const holdBooking = await prisma.booking.create({
      data: {
        bookingNumber,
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

    return sendSuccess(
      res,
      {
        holdId: holdBooking.id,
        bookingNumber: holdBooking.bookingNumber,
        heldUntil: holdBooking.heldUntil,
        expiresSeconds: 600,
        booking: holdBooking,
      },
      201
    );
  } catch (error: any) {
    if (error.code === '23P01' || error.message?.includes('no_overlapping_bookings')) {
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

    // If slotHoldId is provided, convert existing pending hold to confirmed
    if (input.slotHoldId) {
      const existingHold = await prisma.booking.findFirst({
        where: {
          id: input.slotHoldId,
          customerId,
          status: 'pending',
        },
      });

      if (!existingHold) {
        return sendError(res, 'Slot hold expired or not found. Please select a new slot.', 404, 'HOLD_NOT_FOUND');
      }

      if (existingHold.heldUntil && existingHold.heldUntil.getTime() < now.getTime()) {
        await prisma.booking.update({
          where: { id: existingHold.id },
          data: { status: 'expired' },
        });
        return sendError(res, 'Your 10-minute slot hold has expired. Please choose a slot again.', 410, 'HOLD_EXPIRED');
      }

      const confirmedBooking = await prisma.booking.update({
        where: { id: existingHold.id },
        data: {
          customerAddress: input.customerAddress,
          notes: input.notes,
          status: 'confirmed',
          heldUntil: null, // Clear hold limit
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

      // Notify & email parties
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
      }).catch((e) => console.error('[Email] Error sending confirmation email:', e));

      return sendSuccess(res, confirmedBooking);
    }

    // Direct booking creation without prior hold
    const service = await prisma.service.findFirst({
      where: { id: input.serviceId, providerId: input.providerId, isActive: true },
    });

    if (!service) {
      return sendError(res, 'Selected service is invalid or unavailable', 404, 'NOT_FOUND');
    }

    // Conflict check: active confirmed/in_progress bookings or non-expired pending holds
    const conflict = await prisma.booking.findFirst({
      where: {
        providerId: input.providerId,
        startTs: { lt: endTs },
        endTs: { gt: startTs },
        OR: [
          { status: { in: ['confirmed', 'in_progress'] } },
          {
            status: 'pending',
            heldUntil: { gt: now },
            customerId: { not: customerId },
          },
        ],
      },
    });

    if (conflict) {
      return sendError(res, 'This time slot has already been booked', 409, 'SLOT_CONFLICT');
    }

    const bookingNumber = `BW-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 900 + 100)}`;

    const newBooking = await prisma.booking.create({
      data: {
        bookingNumber,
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

    // Notify & email parties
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
    }).catch((e) => console.error('[Email] Error sending confirmation email:', e));

    return sendSuccess(res, newBooking, 201);
  } catch (error: any) {
    if (error.code === '23P01' || error.message?.includes('no_overlapping_bookings')) {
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

    // Ensure user is customer, assigned provider, or admin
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
 * Cancel a booking with reason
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

    const booking = await prisma.booking.findUnique({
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
      return sendError(res, 'Booking not found', 404, 'NOT_FOUND');
    }

    const actor = resolveCancellationActor({
      userId,
      userRole,
      booking,
    });

    if (!actor.isAuthorized || !actor.actorRole || !actor.actorName) {
      return sendError(res, 'Unauthorized to cancel this booking', 403, 'FORBIDDEN');
    }

    if (!['pending', 'confirmed'].includes(booking.status)) {
      return sendError(
        res,
        `Cannot cancel a booking that is already ${booking.status}`,
        400,
        'CANNOT_CANCEL'
      );
    }

    const cancelledAt = new Date();
    const updateResult = await prisma.booking.updateMany({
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
      return sendError(
        res,
        'Cannot cancel a booking that has already been cancelled or updated',
        400,
        'CANNOT_CANCEL'
      );
    }

    // Persist audit entry with actual cancellation actor metadata
    if (typeof prisma.auditLog?.create === 'function') {
      try {
        await prisma.auditLog.create({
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

    const notifications = buildCancellationNotifications({
      actorRole: actor.actorRole,
      actorName: actor.actorName,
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

    const customerRefundAmount =
      booking.payment?.status === 'completed' ? Number(booking.totalAmount) : undefined;

    if (booking.customer?.email) {
      sendBookingCancellationEmail({
        toEmail: booking.customer.email,
        recipientName: booking.customer.name,
        bookingNumber: booking.bookingNumber,
        serviceTitle: booking.service.title,
        reason: trimmedReason,
        refundAmount: customerRefundAmount,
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
 * Reschedule a booking to a new time slot
 */
router.post('/:id/reschedule', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const input = RescheduleBookingSchema.parse(req.body);
    const userId = req.user!.userId;
    const newStartTs = new Date(input.newStartTs);
    const newEndTs = new Date(input.newEndTs);

    const booking = await prisma.booking.findUnique({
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
      return sendError(res, 'Booking not found', 404, 'NOT_FOUND');
    }

    if (booking.customerId !== userId && req.user!.role !== 'ADMIN') {
      return sendError(res, 'Only the customer can reschedule their booking', 403, 'FORBIDDEN');
    }

    if (!['pending', 'confirmed'].includes(booking.status)) {
      return sendError(res, `Cannot reschedule a ${booking.status} booking`, 400, 'CANNOT_RESCHEDULE');
    }

    // Check conflict for new time slot
    const conflict = await prisma.booking.findFirst({
      where: {
        id: { not: booking.id },
        providerId: booking.providerId,
        startTs: { lt: newEndTs },
        endTs: { gt: newStartTs },
        status: { in: ['pending', 'confirmed', 'in_progress'] },
      },
    });

    if (conflict) {
      return sendError(res, 'The requested new slot is not available', 409, 'SLOT_CONFLICT');
    }

    const rescheduled = await prisma.booking.update({
      where: { id: booking.id },
      data: {
        startTs: newStartTs,
        endTs: newEndTs,
        notes: input.reason
          ? `${booking.notes || ''}\n[Rescheduled]: ${input.reason}`.trim()
          : booking.notes,
      },
    });

    // Notify parties
    createNotification({
      userId: booking.customerId,
      type: NotificationType.BOOKING_CONFIRMED,
      title: 'Booking Rescheduled',
      message: `Your booking #${booking.bookingNumber} (${booking.service.title}) has been moved to ${newStartTs.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })}`,
      link: `/bookings/${booking.id}`,
    }).catch((e) => console.error('[Notification] Reschedule customer error:', e));

    createNotification({
      userId: booking.provider.userId,
      type: NotificationType.BOOKING_CONFIRMED,
      title: 'Booking Rescheduled by Customer',
      message: `Booking #${booking.bookingNumber} (${booking.service.title}) rescheduled to ${newStartTs.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })}`,
      link: `/bookings/${booking.id}`,
    }).catch((e) => console.error('[Notification] Reschedule provider error:', e));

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

    return sendSuccess(res, rescheduled);
  } catch (error: any) {
    if (error.code === '23P01' || error.message?.includes('no_overlapping_bookings')) {
      return sendError(res, 'The requested new time slot has already been booked', 409, 'SLOT_CONFLICT');
    }
    return next(error);
  }
});

// =============================================================================
// PROVIDER BOOKING LIFECYCLE TRANSITIONS (Accept / Start / Complete)
// =============================================================================

/**
 * Provider: Accept a pending booking -> confirmed
 */
router.post('/:id/accept', requireAuth, requireRole('PROVIDER', 'ADMIN'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const booking = await prisma.booking.findUnique({
      where: { id: req.params.id },
      include: {
        provider: { select: { id: true, userId: true, businessName: true } },
        service: { select: { title: true } },
      },
    });

    if (!booking) {
      return sendError(res, 'Booking not found', 404, 'NOT_FOUND');
    }

    if (booking.provider.userId !== req.user!.userId && req.user!.role !== 'ADMIN') {
      return sendError(res, 'Unauthorized to manage another provider booking', 403, 'FORBIDDEN');
    }

    if (booking.status !== 'pending') {
      return sendError(res, `Only pending bookings can be accepted (current: ${booking.status})`, 400, 'INVALID_STATUS_TRANSITION');
    }

    const updated = await prisma.booking.update({
      where: { id: booking.id },
      data: { status: 'confirmed' },
    });

    createNotification({
      userId: booking.customerId,
      type: NotificationType.BOOKING_CONFIRMED,
      title: 'Booking Confirmed!',
      message: `${booking.provider.businessName} confirmed your appointment #${booking.bookingNumber} (${booking.service.title}).`,
      link: `/bookings/${booking.id}`,
    }).catch((e) => console.error('[Notification] Accept booking error:', e));

    return sendSuccess(res, updated);
  } catch (error) {
    return next(error);
  }
});

/**
 * Provider: Mark confirmed booking as in_progress
 */
router.post('/:id/start', requireAuth, requireRole('PROVIDER', 'ADMIN'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const booking = await prisma.booking.findUnique({
      where: { id: req.params.id },
      include: {
        provider: { select: { id: true, userId: true, businessName: true } },
      },
    });

    if (!booking) {
      return sendError(res, 'Booking not found', 404, 'NOT_FOUND');
    }

    if (booking.provider.userId !== req.user!.userId && req.user!.role !== 'ADMIN') {
      return sendError(res, 'Unauthorized to manage another provider booking', 403, 'FORBIDDEN');
    }

    if (booking.status !== 'confirmed') {
      return sendError(res, `Only confirmed bookings can be started (current: ${booking.status})`, 400, 'INVALID_STATUS_TRANSITION');
    }

    const updated = await prisma.booking.update({
      where: { id: booking.id },
      data: { status: 'in_progress' },
    });

    return sendSuccess(res, updated);
  } catch (error) {
    return next(error);
  }
});

/**
 * Provider: Mark confirmed or in_progress booking as completed
 */
router.post('/:id/complete', requireAuth, requireRole('PROVIDER', 'ADMIN'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const booking = await prisma.booking.findUnique({
      where: { id: req.params.id },
      include: {
        provider: { select: { id: true, userId: true, businessName: true } },
        service: { select: { title: true } },
      },
    });

    if (!booking) {
      return sendError(res, 'Booking not found', 404, 'NOT_FOUND');
    }

    if (booking.provider.userId !== req.user!.userId && req.user!.role !== 'ADMIN') {
      return sendError(res, 'Unauthorized to manage another provider booking', 403, 'FORBIDDEN');
    }

    if (!['confirmed', 'in_progress'].includes(booking.status)) {
      return sendError(res, `Cannot complete a booking with status ${booking.status}`, 400, 'INVALID_STATUS_TRANSITION');
    }

    const updated = await prisma.booking.update({
      where: { id: booking.id },
      data: { status: 'completed' },
    });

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
