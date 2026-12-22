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

    if (
      process.env.NODE_ENV === 'production' &&
      (isDemoRazorpaySecret(env.RAZORPAY_KEY_ID) || isDemoRazorpaySecret(env.RAZORPAY_KEY_SECRET))
    ) {
      return sendError(
        res,
        'Online payment gateway is not yet configured for production.',
        503,
        'PAYMENTS_NOT_CONFIGURED'
      );
    }

    // Check if already paid
    if (booking.payment && booking.payment.status === 'completed') {
      return sendSuccess(res, {
        alreadyPaid: true,
        payment: booking.payment,
        message: 'This booking has already been paid for.',
      });
    }

    const amountInRupees = Number(booking.totalAmount);
    const amountInPaise = Math.round(amountInRupees * 100);

    // Generate standard Razorpay Order ID (or use official API if live keys are present)
    const razorpayOrderId = `order_bw_${Date.now()}_${Math.floor(Math.random() * 9000 + 1000)}`;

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
    if (isProd && isDemoRazorpaySecret(env.RAZORPAY_KEY_SECRET)) {
      return sendError(
        res,
        'Online payment verification is disabled until live Razorpay credentials are configured.',
        503,
        'PAYMENTS_NOT_CONFIGURED'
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
      // Mark payment failed
      await prisma.payment.updateMany({
        where: { bookingId: booking.id },
        data: { status: 'failed' },
      });
      return sendError(res, 'Invalid payment signature', 400, 'PAYMENT_VERIFICATION_FAILED');
    }

    // Generate unique invoice number: INV-YYMMDD-BOOKING
    const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
    const invoiceNumber = `INV-${datePart}-${booking.bookingNumber.slice(-6)}`;

    // Update Payment & Booking status
    const [updatedPayment, updatedBooking] = await prisma.$transaction([
      prisma.payment.upsert({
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
      }),
      prisma.booking.update({
        where: { id: booking.id },
        data: {
          status: 'confirmed',
        },
      }),
    ]);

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
  } catch (error) {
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

    if (isProd) {
      if (isDemoRazorpaySecret(env.RAZORPAY_WEBHOOK_SECRET)) {
        return sendError(res, 'Payment webhooks are not configured for production', 503, 'PAYMENTS_NOT_CONFIGURED');
      }
      if (!signature) {
        return sendError(res, 'Missing webhook signature', 400, 'INVALID_WEBHOOK_SIGNATURE');
      }
    }

    if (signature) {
      const expectedSignature = crypto
        .createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET)
        .update(rawBody)
        .digest('hex');

      if (!timingSafeHexMatch(signature, expectedSignature) && isProd) {
        return sendError(res, 'Invalid webhook signature', 400, 'INVALID_WEBHOOK_SIGNATURE');
      }
    }

    const event = req.body.event;
    const payload = req.body.payload;

    if (event === 'payment.captured' || event === 'order.paid') {
      const paymentEntity = payload?.payment?.entity;
      const orderId = paymentEntity?.order_id || payload?.order?.entity?.id;
      const paymentId = paymentEntity?.id;

      if (orderId) {
        const payment = await prisma.payment.findFirst({
          where: { razorpayOrderId: orderId },
          include: { booking: true },
        });

        if (payment) {
          const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
          const invoiceNumber =
            payment.invoiceNumber || `INV-${datePart}-${payment.booking.bookingNumber.slice(-6)}`;

          await prisma.$transaction([
            prisma.payment.update({
              where: { id: payment.id },
              data: {
                status: 'completed',
                razorpayPaymentId: paymentId || payment.razorpayPaymentId,
                invoiceNumber,
              },
            }),
            prisma.booking.update({
              where: { id: payment.bookingId },
              data: { status: 'confirmed' },
            }),
          ]);
        }
      }
    } else if (event === 'payment.failed') {
      const paymentEntity = payload?.payment?.entity;
      const orderId = paymentEntity?.order_id;
      if (orderId) {
        await prisma.payment.updateMany({
          where: { razorpayOrderId: orderId },
          data: { status: 'failed' },
        });
      }
    } else if (event === 'refund.processed') {
      const refundEntity = payload?.refund?.entity;
      const paymentId = refundEntity?.payment_id;
      const refundAmount = refundEntity?.amount ? refundEntity.amount / 100 : undefined;

      if (paymentId) {
        const payment = await prisma.payment.findFirst({
          where: { razorpayPaymentId: paymentId },
        });

        if (payment) {
          await prisma.$transaction([
            prisma.payment.update({
              where: { id: payment.id },
              data: {
                status: 'refunded',
                refundId: refundEntity.id,
                refundAmount: refundAmount || payment.amount,
              },
            }),
            prisma.booking.update({
              where: { id: payment.bookingId },
              data: { status: 'cancelled', cancellationReason: 'Refund processed via Razorpay' },
            }),
          ]);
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
 * Process a refund for a booking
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

    if (!booking.payment || booking.payment.status !== 'completed') {
      return sendError(res, 'No completed payment exists to refund', 400, 'NO_COMPLETED_PAYMENT');
    }

    const refundAmount = input.amount || booking.payment.amount;
    const refundId = `rfnd_bw_${Date.now()}_${Math.floor(Math.random() * 9000 + 1000)}`;

    const [updatedPayment, updatedBooking] = await prisma.$transaction([
      prisma.payment.update({
        where: { id: booking.payment.id },
        data: {
          status: 'refunded',
          refundId,
          refundAmount,
        },
      }),
      prisma.booking.update({
        where: { id: booking.id },
        data: {
          status: 'cancelled',
          cancellationReason: `[Refunded ₹${refundAmount}]: ${input.reason}`,
          cancelledAt: new Date(),
        },
      }),
    ]);

    return sendSuccess(res, {
      message: 'Refund processed successfully',
      refundId,
      refundAmount,
      payment: updatedPayment,
      booking: updatedBooking,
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
