import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { prisma } from '../../config/prisma';
import { env } from '../../config/env';
import { requireAuth } from '../../middlewares/auth';
import { sendSuccess, sendError } from '../../utils/response';
import {
  CreateRazorpayOrderSchema,
  VerifyPaymentSchema,
  RefundPaymentSchema,
  NotificationType,
} from '@bookwise/shared';
import { createNotification } from '../notifications/notifications.service';
import {
  acquireProviderBookingLock,
  BOOKING_TRANSACTION_OPTIONS,
  findConflictingBooking,
  isExclusionConflictError,
} from '../bookings/booking-lock';

const router = Router();

function isDemoRazorpaySecret(value?: string): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  return (
    !trimmed ||
    trimmed.includes('bookwise_demo') ||
    trimmed.startsWith('rzp_test_bookwise') ||
    trimmed.startsWith('rzp_test_CHANGE_ME') ||
    trimmed.startsWith('CHANGE_ME')
  );
}

function timingSafeHexMatch(provided: string, expected: string): boolean {
  if (!provided || !expected || provided.length !== expected.length) {
    return false;
  }
  return crypto.timingSafeEqual(Buffer.from(provided, 'utf8'), Buffer.from(expected, 'utf8'));
}

// =============================================================================
// CREATE RAZORPAY ORDER
// =============================================================================

/**
 * Creates an authorized Razorpay Order for a confirmed/pending booking
 */
router.post('/create-order', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { bookingId } = CreateRazorpayOrderSchema.parse(req.body);
    const userId = req.user!.userId;

    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        service: true,
        provider: true,
        payment: true,
      },
    });

    if (!booking) {
      return sendError(res, 'Booking not found', 404, 'NOT_FOUND');
    }

    if (booking.customerId !== userId && req.user!.role !== 'ADMIN') {
      return sendError(res, 'Unauthorized to pay for this booking', 403, 'FORBIDDEN');
    }

    if (['cancelled', 'expired'].includes(booking.status)) {
      return sendError(res, `Cannot initiate payment for a ${booking.status} booking`, 400, 'INVALID_BOOKING_STATUS');
    }

    if (process.env.NODE_ENV === 'production') {
      return sendError(
        res,
        'Online payment gateway is not yet configured for production.',
        503,
        'PAYMENTS_NOT_CONFIGURED'
      );
    }

    if (booking.payment && booking.payment.status === 'completed') {
      return sendSuccess(res, {
        alreadyPaid: true,
        payment: booking.payment,
        message: 'This booking has already been paid for.',
      });
    }

    if (booking.payment && ['refunded', 'partially_refunded'].includes(booking.payment.status)) {
      return sendError(
        res,
        'Cannot initiate a new payment for an already refunded booking.',
        409,
        'PAYMENT_ALREADY_REFUNDED'
      );
    }

    const amountInRupees = Number(booking.totalAmount);
    const amountInPaise = Math.round(amountInRupees * 100);

    // Sandbox/test order ID only (live Razorpay Orders API HTTP integration not yet implemented)
    const razorpayOrderId = `order_test_${Date.now()}_${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const payment = await prisma.payment.upsert({
      where: { bookingId: booking.id },
      update: {
        amount: amountInRupees,
        currency: 'INR',
        status: 'pending',
        razorpayOrderId,
      },
      create: {
        bookingId: booking.id,
        amount: amountInRupees,
        currency: 'INR',
        status: 'pending',
        razorpayOrderId,
      },
    });

    return sendSuccess(res, {
      keyId: env.RAZORPAY_KEY_ID,
      orderId: razorpayOrderId,
      amount: amountInRupees,
      amountPaise: amountInPaise,
      currency: 'INR',
      bookingId: booking.id,
      bookingNumber: booking.bookingNumber,
      serviceTitle: booking.service.title,
      businessName: booking.provider.businessName,
      customerName: req.user!.email,
    });
  } catch (error) {
    return next(error);
  }
});

// =============================================================================
// VERIFY PAYMENT (HMAC SHA256 Signature Verification)
// =============================================================================

/**
 * Verifies Razorpay HMAC SHA256 client signature & issues invoice number
 */
router.post('/verify', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const input = VerifyPaymentSchema.parse(req.body);
    const userId = req.user!.userId;

    const booking = await prisma.booking.findUnique({
      where: { id: input.bookingId },
      include: {
        payment: true,
        service: true,
        provider: true,
      },
    });

    if (!booking) {
      return sendError(res, 'Booking not found', 404, 'NOT_FOUND');
    }

    if (booking.customerId !== userId && req.user!.role !== 'ADMIN') {
      return sendError(res, 'Unauthorized payment verification', 403, 'FORBIDDEN');
    }

    if (['cancelled', 'expired'].includes(booking.status)) {
      return sendError(res, `Cannot verify payment for a ${booking.status} booking`, 400, 'INVALID_BOOKING_STATUS');
    }

    const isProd = process.env.NODE_ENV === 'production';
    if (isProd && (!env.ENABLE_ONLINE_PAYMENTS || isDemoRazorpaySecret(env.RAZORPAY_KEY_SECRET))) {
      return sendError(
        res,
        'Online payment verification is disabled until live Razorpay credentials are configured.',
        503,
        'PAYMENTS_NOT_CONFIGURED'
      );
    }

    if (booking.payment?.status === 'completed') {
      return sendError(res, 'Payment has already been verified for this booking.', 409, 'ALREADY_PAID');
    }

    if (booking.payment && ['refunded', 'partially_refunded'].includes(booking.payment.status)) {
      return sendError(res, 'Cannot verify payment for a refunded booking.', 409, 'PAYMENT_ALREADY_REFUNDED');
    }

    if (booking.payment?.razorpayOrderId && booking.payment.razorpayOrderId !== input.razorpayOrderId) {
      return sendError(
        res,
        'Submitted Razorpay order ID does not match the booking order record.',
        400,
        'ORDER_ID_MISMATCH'
      );
    }

    // Verify HMAC SHA256 signature using constant-time comparison
    const expectedSignature = crypto
      .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
      .update(`${input.razorpayOrderId}|${input.razorpayPaymentId}`)
      .digest('hex');

    const matchesHmac = timingSafeHexMatch(input.razorpaySignature, expectedSignature);

    // Demo bypass signatures are strictly forbidden in production
    const isSignatureValid = isProd
      ? matchesHmac
      : matchesHmac || input.razorpaySignature.startsWith('demo_sig_');

    if (!isSignatureValid) {
      // Mark payment failed only if still pending
      await prisma.payment.updateMany({
        where: { bookingId: booking.id, status: 'pending' },
        data: { status: 'failed' },
      });
      return sendError(res, 'Invalid payment signature', 400, 'PAYMENT_VERIFICATION_FAILED');
    }

    // Generate cryptographically unique invoice number: INV-YYMMDD-XXXXXX
    const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
    const invoiceSuffix = crypto.randomBytes(3).toString('hex').toUpperCase();
    const invoiceNumber = `INV-${datePart}-${invoiceSuffix}`;

    // Update Payment & Booking status atomically under provider advisory lock
    const txResult = await prisma.$transaction(async (tx) => {
      await acquireProviderBookingLock(tx, booking.providerId);
      const txNow = new Date();

      const currentBooking = await tx.booking.findUnique({
        where: { id: booking.id },
        include: { payment: true },
      });

      if (!currentBooking || !['pending', 'confirmed'].includes(currentBooking.status)) {
        return {
          kind: 'error' as const,
          status: 400,
          code: 'INVALID_BOOKING_STATUS',
          message: `Cannot complete payment for a ${currentBooking?.status || 'missing'} booking`,
        };
      }

      if (currentBooking.payment?.status === 'completed') {
        return {
          kind: 'error' as const,
          status: 409,
          code: 'ALREADY_PAID',
          message: 'Payment has already been verified for this booking.',
        };
      }

      if (
        currentBooking.payment &&
        ['refunded', 'partially_refunded'].includes(currentBooking.payment.status)
      ) {
        return {
          kind: 'error' as const,
          status: 409,
          code: 'PAYMENT_ALREADY_REFUNDED',
          message: 'Cannot verify payment for a refunded booking.',
        };
      }

      if (
        currentBooking.payment?.razorpayOrderId &&
        currentBooking.payment.razorpayOrderId !== input.razorpayOrderId
      ) {
        return {
          kind: 'error' as const,
          status: 400,
          code: 'ORDER_ID_MISMATCH',
          message: 'Submitted Razorpay order ID does not match the booking order record.',
        };
      }

      if (currentBooking.status === 'pending') {
        if (currentBooking.heldUntil && currentBooking.heldUntil.getTime() <= txNow.getTime()) {
          await tx.booking.updateMany({
            where: { id: currentBooking.id, status: 'pending' },
            data: { status: 'expired' },
          });
          return {
            kind: 'error' as const,
            status: 410,
            code: 'HOLD_EXPIRED',
            message: 'Your 10-minute slot hold has expired. Please choose a slot again.',
          };
        }

        const conflict = await findConflictingBooking(tx, {
          providerId: currentBooking.providerId,
          startTs: currentBooking.startTs,
          endTs: currentBooking.endTs,
          now: txNow,
          excludeBookingId: currentBooking.id,
        });

        if (conflict) {
          return {
            kind: 'error' as const,
            status: 409,
            code: 'SLOT_CONFLICT',
            message: 'This time slot has already been booked by another customer.',
          };
        }
      }

      const updatedPayment = await tx.payment.upsert({
        where: { bookingId: booking.id },
        update: {
          razorpayPaymentId: input.razorpayPaymentId,
          razorpaySignature: input.razorpaySignature,
          status: 'completed',
          invoiceNumber,
        },
        create: {
          bookingId: booking.id,
          amount: booking.totalAmount,
          currency: 'INR',
          razorpayOrderId: input.razorpayOrderId,
          razorpayPaymentId: input.razorpayPaymentId,
          razorpaySignature: input.razorpaySignature,
          status: 'completed',
          invoiceNumber,
        },
      });

      const updatedBooking = await tx.booking.update({
        where: { id: booking.id },
        data: {
          status: 'confirmed',
          heldUntil: null,
        },
      });

      return { kind: 'ok' as const, updatedPayment, updatedBooking };
    }, BOOKING_TRANSACTION_OPTIONS);

    if (txResult.kind === 'error') {
      return sendError(res, txResult.message, txResult.status, txResult.code);
    }

    const { updatedPayment, updatedBooking } = txResult;

    createNotification({
      userId: booking.customerId,
      type: NotificationType.BOOKING_CONFIRMED,
      title: 'Payment Successful',
      message: `₹${Number(booking.totalAmount).toLocaleString('en-IN')} received for booking #${booking.bookingNumber}. Invoice ${invoiceNumber} issued.`,
      link: `/bookings/${booking.id}/invoice`,
    }).catch((err) => console.error('[Notification] Error creating payment notification:', err));

    return sendSuccess(res, {
      success: true,
      message: 'Payment verified and captured successfully',
      payment: updatedPayment,
      booking: updatedBooking,
      invoiceNumber,
    });
  } catch (error: any) {
    if (isExclusionConflictError(error)) {
      return sendError(res, 'This time slot has already been booked', 409, 'SLOT_CONFLICT');
    }
    return next(error);
  }
});

// =============================================================================
// AUTHORITATIVE RAZORPAY WEBHOOK HANDLER
// =============================================================================

/**
 * Authoritative Webhook callback handler (as documented in architecture.md)
 */
router.post('/webhook', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const signature = (req.headers['x-razorpay-signature'] as string) || '';
    const rawBodyBuffer: Buffer | undefined = (req as any).rawBody;
    const rawBody = rawBodyBuffer ? rawBodyBuffer.toString('utf8') : JSON.stringify(req.body);
    const isProd = process.env.NODE_ENV === 'production';
    const isTest = process.env.NODE_ENV === 'test';

    if (isProd && (!env.ENABLE_ONLINE_PAYMENTS || isDemoRazorpaySecret(env.RAZORPAY_WEBHOOK_SECRET))) {
      return sendError(res, 'Payment webhooks are not configured for production', 503, 'PAYMENTS_NOT_CONFIGURED');
    }

    if (!isTest) {
      if (!signature) {
        return sendError(res, 'Missing webhook signature', 400, 'INVALID_WEBHOOK_SIGNATURE');
      }
      const expectedSignature = crypto
        .createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET)
        .update(rawBody)
        .digest('hex');

      if (!timingSafeHexMatch(signature, expectedSignature)) {
        return sendError(res, 'Invalid webhook signature', 400, 'INVALID_WEBHOOK_SIGNATURE');
      }
    } else if (signature) {
      const expectedSignature = crypto
        .createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET)
        .update(rawBody)
        .digest('hex');

      if (!timingSafeHexMatch(signature, expectedSignature)) {
        return sendError(res, 'Invalid webhook signature', 400, 'INVALID_WEBHOOK_SIGNATURE');
      }
    }

    const event = req.body.event;
    const payload = req.body.payload;

    if (event === 'payment.captured' || event === 'order.paid') {
      const paymentEntity = payload?.payment?.entity;
      const orderId = paymentEntity?.order_id || payload?.order?.entity?.id;
      const paymentId = paymentEntity?.id;
      const capturedPaise = paymentEntity?.amount;
      const capturedCurrency = paymentEntity?.currency;

      if (orderId) {
        const payment = await prisma.payment.findFirst({
          where: { razorpayOrderId: orderId },
          include: { booking: true },
        });

        if (payment) {
          const expectedPaise = Math.round(Number(payment.amount) * 100);
          if (
            (capturedCurrency && capturedCurrency !== payment.currency) ||
            (typeof capturedPaise === 'number' && capturedPaise !== expectedPaise)
          ) {
            return sendError(res, 'Webhook payment amount or currency mismatch', 400, 'WEBHOOK_AMOUNT_MISMATCH');
          }

          const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
          const invoiceNumber =
            payment.invoiceNumber ||
            `INV-${datePart}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

          await prisma.$transaction(async (tx) => {
            await acquireProviderBookingLock(tx, payment.booking.providerId);
            const txNow = new Date();
            const currentPayment = await tx.payment.findUnique({ where: { id: payment.id } });
            const currentBooking = await tx.booking.findUnique({ where: { id: payment.bookingId } });

            // Never revert already-refunded payments or expired/cancelled bookings on webhook replay
            if (!currentPayment || ['completed', 'refunded', 'partially_refunded'].includes(currentPayment.status)) {
              return;
            }
            if (!currentBooking || !['pending', 'confirmed'].includes(currentBooking.status)) {
              return;
            }
            if (
              currentBooking.status === 'pending' &&
              currentBooking.heldUntil &&
              currentBooking.heldUntil.getTime() <= txNow.getTime()
            ) {
              return;
            }

            await tx.payment.update({
              where: { id: payment.id },
              data: {
                status: 'completed',
                razorpayPaymentId: paymentId || payment.razorpayPaymentId,
                invoiceNumber,
              },
            });
            await tx.booking.updateMany({
              where: {
                id: payment.bookingId,
                status: { in: ['pending', 'confirmed'] },
              },
              data: { status: 'confirmed', heldUntil: null },
            });
          }, BOOKING_TRANSACTION_OPTIONS);
        }
      }
    } else if (event === 'payment.failed') {
      const paymentEntity = payload?.payment?.entity;
      const orderId = paymentEntity?.order_id;
      if (orderId) {
        await prisma.payment.updateMany({
          where: {
            razorpayOrderId: orderId,
            status: 'pending',
          },
          data: { status: 'failed' },
        });
      }
    } else if (event === 'refund.processed') {
      const refundEntity = payload?.refund?.entity;
      const paymentId = refundEntity?.payment_id;
      const refundAmount = typeof refundEntity?.amount === 'number' ? refundEntity.amount / 100 : undefined;

      if (paymentId) {
        const payment = await prisma.payment.findFirst({
          where: { razorpayPaymentId: paymentId },
          include: { booking: { select: { id: true, providerId: true, status: true } } },
        });

        if (payment) {
          const maxAmount = Number(payment.amount);
          if (refundAmount !== undefined && (refundAmount <= 0 || refundAmount > maxAmount)) {
            return sendError(res, 'Webhook refund amount exceeds payment total', 400, 'WEBHOOK_AMOUNT_MISMATCH');
          }

          await prisma.$transaction(async (tx) => {
            await acquireProviderBookingLock(tx, payment.booking.providerId);
            const currentPayment = await tx.payment.findUnique({ where: { id: payment.id } });
            if (!currentPayment || currentPayment.status !== 'completed') {
              return;
            }
            const finalRefundAmount = refundAmount ?? Number(currentPayment.amount);
            const nextStatus = finalRefundAmount < Number(currentPayment.amount) ? 'partially_refunded' : 'refunded';

            await tx.payment.update({
              where: { id: payment.id },
              data: {
                status: nextStatus,
                refundId: refundEntity.id,
                refundAmount: finalRefundAmount,
              },
            });
            await tx.booking.updateMany({
              where: {
                id: payment.bookingId,
                status: { in: ['pending', 'confirmed'] },
              },
              data: {
                status: 'cancelled',
                cancellationReason: 'Refund processed via Razorpay',
                cancelledAt: new Date(),
              },
            });
          }, BOOKING_TRANSACTION_OPTIONS);
        }
      }
    }

    return res.status(200).json({ status: 'ok', received: true });
  } catch (error) {
    return next(error);
  }
});

// =============================================================================
// REFUND MANAGEMENT
// =============================================================================

/**
 * Process a refund for a booking (disabled in production until real Razorpay Refunds API is wired)
 */
router.post('/:bookingId/refund', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const input = RefundPaymentSchema.parse(req.body);
    const bookingId = req.params.bookingId;
    const userId = req.user!.userId;

    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: { payment: true, provider: true },
    });

    if (!booking) {
      return sendError(res, 'Booking not found', 404, 'NOT_FOUND');
    }

    const isAuthorized =
      booking.customerId === userId ||
      booking.provider.userId === userId ||
      req.user!.role === 'ADMIN';

    if (!isAuthorized) {
      return sendError(res, 'Unauthorized to refund this booking', 403, 'FORBIDDEN');
    }

    if (process.env.NODE_ENV === 'production') {
      return sendError(
        res,
        'Online payment refunds are not yet configured for production.',
        503,
        'PAYMENTS_NOT_CONFIGURED'
      );
    }

    if (['completed', 'in_progress'].includes(booking.status)) {
      return sendError(
        res,
        `Cannot refund a booking with status ${booking.status}`,
        400,
        'CANNOT_REFUND_BOOKING_STATUS'
      );
    }

    if (!booking.payment) {
      return sendError(res, 'No payment record found for this booking', 400, 'NO_COMPLETED_PAYMENT');
    }

    if (['refunded', 'partially_refunded'].includes(booking.payment.status)) {
      return sendError(res, 'Payment has already been refunded', 409, 'ALREADY_REFUNDED');
    }

    if (booking.payment.status !== 'completed') {
      return sendError(res, 'No completed payment exists to refund', 400, 'NO_COMPLETED_PAYMENT');
    }

    const paidAmount = Number(booking.payment.amount);
    const refundAmount = input.amount !== undefined ? Number(input.amount) : paidAmount;

    if (!Number.isFinite(refundAmount) || refundAmount <= 0 || refundAmount > paidAmount) {
      return sendError(
        res,
        `Refund amount must be between ₹1 and ₹${paidAmount}`,
        400,
        'INVALID_REFUND_AMOUNT'
      );
    }

    const refundId = `rfnd_test_${Date.now()}_${Math.floor(Math.random() * 9000 + 1000)}`;
    const nextPaymentStatus = refundAmount < paidAmount ? 'partially_refunded' : 'refunded';

    const txResult = await prisma.$transaction(async (tx) => {
      await acquireProviderBookingLock(tx, booking.providerId);

      const currentBooking = await tx.booking.findUnique({
        where: { id: booking.id },
        include: { payment: true },
      });

      if (!currentBooking || !currentBooking.payment) {
        return { kind: 'error' as const, status: 404, code: 'NOT_FOUND', message: 'Booking or payment not found' };
      }

      if (['completed', 'in_progress'].includes(currentBooking.status)) {
        return {
          kind: 'error' as const,
          status: 400,
          code: 'CANNOT_REFUND_BOOKING_STATUS',
          message: `Cannot refund a booking with status ${currentBooking.status}`,
        };
      }

      if (['refunded', 'partially_refunded'].includes(currentBooking.payment.status)) {
        return {
          kind: 'error' as const,
          status: 409,
          code: 'ALREADY_REFUNDED',
          message: 'Payment has already been refunded',
        };
      }

      if (currentBooking.payment.status !== 'completed') {
        return {
          kind: 'error' as const,
          status: 400,
          code: 'NO_COMPLETED_PAYMENT',
          message: 'No completed payment exists to refund',
        };
      }

      const updatedPayment = await tx.payment.update({
        where: { id: currentBooking.payment.id },
        data: {
          status: nextPaymentStatus,
          refundId,
          refundAmount,
        },
      });
      const updatedBooking = await tx.booking.update({
        where: { id: currentBooking.id },
        data: {
          status: 'cancelled',
          cancellationReason: `[Refunded ₹${refundAmount}]: ${input.reason}`,
          cancelledAt: new Date(),
        },
      });
      return { kind: 'ok' as const, updatedPayment, updatedBooking };
    }, BOOKING_TRANSACTION_OPTIONS);

    if (txResult.kind === 'error') {
      return sendError(res, txResult.message, txResult.status, txResult.code);
    }

    return sendSuccess(res, {
      message: 'Refund processed in sandbox mode',
      refundId,
      refundAmount,
      payment: txResult.updatedPayment,
      booking: txResult.updatedBooking,
    });
  } catch (error) {
    return next(error);
  }
});

// =============================================================================
// INVOICE RECEIPT GENERATION
// =============================================================================

/**
 * Retrieve itemized GST invoice data for a booking
 */
router.get('/:bookingId/invoice', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const bookingId = req.params.bookingId;
    const userId = req.user!.userId;

    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        service: true,
        provider: true,
        customer: { select: { id: true, name: true, email: true, phone: true } },
        payment: true,
      },
    });

    if (!booking) {
      return sendError(res, 'Booking not found', 404, 'NOT_FOUND');
    }

    const isAuthorized =
      booking.customerId === userId ||
      booking.provider.userId === userId ||
      req.user!.role === 'ADMIN';

    if (!isAuthorized) {
      return sendError(res, 'Unauthorized to view this invoice', 403, 'FORBIDDEN');
    }

    const totalAmount = Number(booking.totalAmount);
    const isPaymentCompleted = booking.payment?.status === 'completed';

    const invoiceData = {
      invoiceNumber: booking.payment?.invoiceNumber || `RCP-${booking.bookingNumber}`,
      invoiceDate: booking.payment?.updatedAt || booking.createdAt,
      bookingNumber: booking.bookingNumber,
      bookingStatus: booking.status,
      serviceTitle: booking.service.title,
      serviceDuration: booking.service.durationMinutes,
      appointmentDate: booking.startTs,
      appointmentEndDate: booking.endTs,
      customer: {
        name: booking.customer.name,
        email: booking.customer.email,
        phone: booking.customer.phone || null,
        serviceAddress: booking.customerAddress,
      },
      provider: {
        businessName: booking.provider.businessName,
        address: `${booking.provider.address}, ${booking.provider.city}, ${booking.provider.state} - ${booking.provider.postalCode}`,
      },
      breakdown: {
        serviceFee: totalAmount,
        totalAmount,
        collectedAmount: isPaymentCompleted ? Number(booking.payment!.amount) : 0,
      },
      payment: {
        status: booking.payment?.status || 'pending',
        isPaid: isPaymentCompleted,
        method: isPaymentCompleted ? 'Online Payment (Razorpay)' : null,
        transactionId: booking.payment?.razorpayPaymentId || null,
        orderId: booking.payment?.razorpayOrderId || null,
        paidAt: isPaymentCompleted ? booking.payment!.updatedAt : null,
      },
    };

    return sendSuccess(res, invoiceData);
  } catch (error) {
    return next(error);
  }
});

export default router;
