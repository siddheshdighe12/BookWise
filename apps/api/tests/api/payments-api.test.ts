process.env.NODE_ENV = 'test';
import { describe, it, before, after, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import app from '../../src/index';
import { createTestClient } from '../helpers/test-client';
import { prisma } from '../../src/config/prisma';
import { env } from '../../src/config/env';
import { customerAuthHeader, customer2AuthHeader, TEST_CUSTOMER } from '../helpers/auth-helper';

const client = createTestClient(app);

describe('Payments & GST Invoicing API Routes (/api/v1/payments)', () => {
  const originalBookingFindUnique = prisma.booking.findUnique;
  const originalPaymentFindFirst = prisma.payment.findFirst;
  const originalPaymentFindUnique = prisma.payment.findUnique;
  const originalPaymentUpsert = prisma.payment.upsert;
  const originalPaymentUpdate = prisma.payment.update;
  const originalPaymentUpdateMany = prisma.payment.updateMany;
  const originalBookingUpdate = prisma.booking.update;
  const originalBookingUpdateMany = prisma.booking.updateMany;
  const originalTransaction = prisma.$transaction;
  const originalQueryRaw = prisma.$queryRaw;
  const originalNodeEnv = process.env.NODE_ENV;

  let storedBooking: any;
  let storedPayment: any;

  const mockBookingId = 'bkg_pay_test_001';
  const createFixture = () => ({
    id: mockBookingId,
    bookingNumber: 'BW-555555-888',
    customerId: TEST_CUSTOMER.userId,
    providerId: 'prov_test_payments_001',
    serviceId: 'srv_test_payments_001',
    status: 'confirmed',
    startTs: new Date(Date.now() + 86400000),
    endTs: new Date(Date.now() + 90000000),
    totalAmount: 1180, // ₹1000 base + ₹180 18% GST
    customerAddress: 'Bandra, Mumbai',
    heldUntil: null,
    createdAt: new Date(),
    service: {
      id: 'srv_test_payments_001',
      title: 'AC Gas Refill & Service',
      durationMinutes: 90,
      price: 1180,
    },
    provider: {
      id: 'prov_test_payments_001',
      userId: 'usr_prov_pay_1',
      businessName: 'Cooling Solutions Mumbai',
      address: 'Kurla West',
      city: 'Mumbai',
      postalCode: '400070',
    },
    customer: {
      id: TEST_CUSTOMER.userId,
      name: 'Customer One',
      email: TEST_CUSTOMER.email,
      phone: '+919876543210',
    },
    payment: null,
  });

  before(() => {
    storedBooking = createFixture();
    storedPayment = null;

    prisma.booking.findUnique = (async (args: any) => {
      if (args.where?.id === mockBookingId) {
        return { ...storedBooking, payment: storedPayment ? { ...storedPayment } : null };
      }
      return null;
    }) as any;

    prisma.payment.findUnique = (async (args: any) => {
      if (storedPayment && args?.where?.id === storedPayment.id) {
        return { ...storedPayment };
      }
      return null;
    }) as any;

    prisma.payment.findFirst = (async () =>
      storedPayment
        ? { ...storedPayment, booking: { ...storedBooking } }
        : null) as any;

    prisma.payment.upsert = (async (args: any) => {
      storedPayment = {
        id: 'pay_rec_001',
        bookingId: mockBookingId,
        amount: 1180,
        currency: 'INR',
        status: 'pending',
        razorpayOrderId: 'order_test_12345',
        ...(storedPayment ? args.update : args.create),
      };
      return { ...storedPayment };
    }) as any;

    prisma.payment.update = (async (args: any) => {
      storedPayment = {
        ...(storedPayment || { id: 'pay_rec_001', bookingId: mockBookingId, amount: 1180, currency: 'INR' }),
        ...args.data,
      };
      return { ...storedPayment };
    }) as any;

    prisma.payment.updateMany = (async () => ({ count: 1 })) as any;
    prisma.booking.update = (async (args: any) => {
      storedBooking = { ...storedBooking, ...args.data };
      return { ...storedBooking };
    }) as any;
    prisma.booking.updateMany = (async (args: any) => {
      if (args?.where?.id === mockBookingId && (!args?.where?.status?.in || args.where.status.in.includes(storedBooking.status))) {
        storedBooking = { ...storedBooking, ...args.data };
        return { count: 1 };
      }
      return { count: 0 };
    }) as any;
    prisma.$queryRaw = (async () => [{ pg_advisory_xact_lock: '' }]) as any;

    prisma.$transaction = (async (input: any) => {
      if (Array.isArray(input)) {
        return Promise.all(input);
      }
      if (typeof input === 'function') {
        return input(prisma);
      }
      return input;
    }) as any;
  });

  beforeEach(() => {
    process.env.NODE_ENV = 'test';
    storedBooking = createFixture();
    storedPayment = null;
  });

  afterEach(() => {
    process.env.NODE_ENV = 'test';
  });

  after(() => {
    process.env.NODE_ENV = originalNodeEnv;
    prisma.booking.findUnique = originalBookingFindUnique;
    prisma.payment.findFirst = originalPaymentFindFirst;
    prisma.payment.findUnique = originalPaymentFindUnique;
    prisma.payment.upsert = originalPaymentUpsert;
    prisma.payment.update = originalPaymentUpdate;
    prisma.payment.updateMany = originalPaymentUpdateMany;
    prisma.booking.update = originalBookingUpdate;
    prisma.booking.updateMany = originalBookingUpdateMany;
    prisma.$transaction = originalTransaction;
    prisma.$queryRaw = originalQueryRaw;
  });

  describe('POST /api/v1/payments/create-order', () => {
    it('should create Razorpay order in INR with paise amount', async () => {
      const res = await client({
        method: 'POST',
        url: '/api/v1/payments/create-order',
        headers: customerAuthHeader(),
        body: {
          bookingId: mockBookingId,
        },
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data?.currency, 'INR');
      assert.equal(res.body.data?.amount, 1180);
      assert.equal(res.body.data?.amountPaise, 118000);
      assert.ok(res.body.data?.orderId);
    });

    it('should return 404 for nonexistent booking', async () => {
      const res = await client({
        method: 'POST',
        url: '/api/v1/payments/create-order',
        headers: customerAuthHeader(),
        body: {
          bookingId: 'bkg_nonexistent_99999',
        },
      });

      assert.equal(res.status, 404);
      assert.equal(res.body.success, false);
      assert.equal(res.body.error?.code, 'NOT_FOUND');
    });
  });

  describe('POST /api/v1/payments/verify', () => {
    it('should verify payment signature and generate GST invoice number', async () => {
      const orderId = 'order_valid_12345';
      const paymentId = 'pay_valid_67890';
      const signature = crypto
        .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
        .update(`${orderId}|${paymentId}`)
        .digest('hex');

      const res = await client({
        method: 'POST',
        url: '/api/v1/payments/verify',
        headers: customerAuthHeader(),
        body: {
          bookingId: mockBookingId,
          razorpayOrderId: orderId,
          razorpayPaymentId: paymentId,
          razorpaySignature: signature,
        },
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.ok(res.body.data?.invoiceNumber?.startsWith('INV-'));
    });

    it('should reject mismatched razorpayOrderId with 400 ORDER_ID_MISMATCH', async () => {
      storedPayment = {
        id: 'pay_rec_mismatch',
        bookingId: mockBookingId,
        razorpayOrderId: 'order_expected_111',
        amount: 1180,
        currency: 'INR',
        status: 'pending',
      };
      const wrongOrderId = 'order_forged_999';
      const paymentId = 'pay_valid_67890';
      const signature = crypto
        .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
        .update(`${wrongOrderId}|${paymentId}`)
        .digest('hex');

      const res = await client({
        method: 'POST',
        url: '/api/v1/payments/verify',
        headers: customerAuthHeader(),
        body: {
          bookingId: mockBookingId,
          razorpayOrderId: wrongOrderId,
          razorpayPaymentId: paymentId,
          razorpaySignature: signature,
        },
      });

      assert.equal(res.status, 400);
      assert.equal(res.body.error?.code, 'ORDER_ID_MISMATCH');
    });

    it('should prevent duplicate payment completion (409 ALREADY_PAID) and refunded overwrite (409 PAYMENT_ALREADY_REFUNDED)', async () => {
      const orderId = 'order_valid_12345';
      const paymentId = 'pay_valid_67890';
      const signature = crypto
        .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
        .update(`${orderId}|${paymentId}`)
        .digest('hex');

      storedPayment = {
        id: 'pay_rec_done',
        bookingId: mockBookingId,
        razorpayOrderId: orderId,
        amount: 1180,
        currency: 'INR',
        status: 'completed',
      };
      const dupRes = await client({
        method: 'POST',
        url: '/api/v1/payments/verify',
        headers: customerAuthHeader(),
        body: {
          bookingId: mockBookingId,
          razorpayOrderId: orderId,
          razorpayPaymentId: paymentId,
          razorpaySignature: signature,
        },
      });
      assert.equal(dupRes.status, 409);
      assert.equal(dupRes.body.error?.code, 'ALREADY_PAID');

      storedPayment = {
        id: 'pay_rec_ref',
        bookingId: mockBookingId,
        razorpayOrderId: orderId,
        amount: 1180,
        currency: 'INR',
        status: 'refunded',
      };
      const refRes = await client({
        method: 'POST',
        url: '/api/v1/payments/verify',
        headers: customerAuthHeader(),
        body: {
          bookingId: mockBookingId,
          razorpayOrderId: orderId,
          razorpayPaymentId: paymentId,
          razorpaySignature: signature,
        },
      });
      assert.equal(refRes.status, 409);
      assert.equal(refRes.body.error?.code, 'PAYMENT_ALREADY_REFUNDED');
    });
  });

  describe('GET /api/v1/payments/:bookingId/invoice', () => {
    it('should return real booking amount and payment reconciliation status without inventing GSTIN', async () => {
      const res = await client({
        method: 'GET',
        url: `/api/v1/payments/${mockBookingId}/invoice`,
        headers: customerAuthHeader(),
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data?.breakdown?.totalAmount, 1180);
      assert.equal(res.body.data?.breakdown?.collectedAmount, 0);
      assert.equal(res.body.data?.payment?.status, 'pending');
      assert.equal(res.body.data?.payment?.isPaid, false);
      assert.equal(res.body.data?.provider?.gstin, undefined);
    });
  });

  describe('POST /api/v1/payments/:bookingId/refund & Webhook Safeguards', () => {
    it('rejects refund endpoint in production with 503 PAYMENTS_NOT_CONFIGURED and leaves payment unchanged', async () => {
      process.env.NODE_ENV = 'production';
      storedPayment = { id: 'pay_1', bookingId: mockBookingId, amount: 1180, currency: 'INR', status: 'completed' };

      const res = await client({
        method: 'POST',
        url: `/api/v1/payments/${mockBookingId}/refund`,
        headers: customerAuthHeader(),
        body: { reason: 'Customer cancellation refund request' },
      });

      assert.equal(res.status, 503);
      assert.equal(res.body.error?.code, 'PAYMENTS_NOT_CONFIGURED');
      assert.equal(storedPayment.status, 'completed');
      assert.equal(storedBooking.status, 'confirmed');
    });

    it('protects completed bookings from customer self-refund', async () => {
      storedBooking.status = 'completed';
      storedPayment = { id: 'pay_1', bookingId: mockBookingId, amount: 1180, currency: 'INR', status: 'completed' };

      const res = await client({
        method: 'POST',
        url: `/api/v1/payments/${mockBookingId}/refund`,
        headers: customerAuthHeader(),
        body: { reason: 'Trying to refund completed service' },
      });

      assert.equal(res.status, 400);
      assert.equal(res.body.error?.code, 'CANNOT_REFUND_BOOKING_STATUS');
      assert.equal(storedBooking.status, 'completed');
      assert.equal(storedPayment.status, 'completed');
    });

    it('rejects invalid refund amounts exceeding paid total', async () => {
      storedPayment = { id: 'pay_1', bookingId: mockBookingId, amount: 1180, currency: 'INR', status: 'completed' };

      const res = await client({
        method: 'POST',
        url: `/api/v1/payments/${mockBookingId}/refund`,
        headers: customerAuthHeader(),
        body: { reason: 'Invalid amount request', amount: 9999 },
      });

      assert.equal(res.status, 400);
      assert.equal(res.body.error?.code, 'INVALID_REFUND_AMOUNT');
      assert.equal(storedPayment.status, 'completed');
    });

    it('rejects unauthorized refund attempt by unrelated customer with 403 FORBIDDEN', async () => {
      storedPayment = { id: 'pay_1', bookingId: mockBookingId, amount: 1180, currency: 'INR', status: 'completed' };

      const res = await client({
        method: 'POST',
        url: `/api/v1/payments/${mockBookingId}/refund`,
        headers: customer2AuthHeader(),
        body: { reason: 'Unauthorized attempt' },
      });

      assert.equal(res.status, 403);
      assert.equal(res.body.error?.code, 'FORBIDDEN');
      assert.equal(storedPayment.status, 'completed');
    });

    it('rejects duplicate refund requests with 409 ALREADY_REFUNDED', async () => {
      storedPayment = { id: 'pay_1', bookingId: mockBookingId, amount: 1180, currency: 'INR', status: 'refunded' };

      const res = await client({
        method: 'POST',
        url: `/api/v1/payments/${mockBookingId}/refund`,
        headers: customerAuthHeader(),
        body: { reason: 'Duplicate refund attempt' },
      });

      assert.equal(res.status, 409);
      assert.equal(res.body.error?.code, 'ALREADY_REFUNDED');
    });

    it('rejects refund when no completed payment exists (missing or pending payment)', async () => {
      storedPayment = null;
      const missingRes = await client({
        method: 'POST',
        url: `/api/v1/payments/${mockBookingId}/refund`,
        headers: customerAuthHeader(),
        body: { reason: 'No payment exists' },
      });
      assert.equal(missingRes.status, 400);
      assert.equal(missingRes.body.error?.code, 'NO_COMPLETED_PAYMENT');

      storedPayment = { id: 'pay_1', bookingId: mockBookingId, amount: 1180, currency: 'INR', status: 'pending' };
      const pendingRes = await client({
        method: 'POST',
        url: `/api/v1/payments/${mockBookingId}/refund`,
        headers: customerAuthHeader(),
        body: { reason: 'Pending payment cannot be refunded' },
      });
      assert.equal(pendingRes.status, 400);
      assert.equal(pendingRes.body.error?.code, 'NO_COMPLETED_PAYMENT');
    });

    it('prevents /verify from confirming an expired pending slot hold', async () => {
      storedBooking.status = 'pending';
      storedBooking.heldUntil = new Date(Date.now() - 30_000);
      const orderId = 'order_exp_123';
      const paymentId = 'pay_exp_456';
      const signature = crypto
        .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
        .update(`${orderId}|${paymentId}`)
        .digest('hex');

      const res = await client({
        method: 'POST',
        url: '/api/v1/payments/verify',
        headers: customerAuthHeader(),
        body: {
          bookingId: mockBookingId,
          razorpayOrderId: orderId,
          razorpayPaymentId: paymentId,
          razorpaySignature: signature,
        },
      });

      assert.equal(res.status, 410);
      assert.equal(res.body.error?.code, 'HOLD_EXPIRED');
      assert.equal(storedBooking.status, 'expired');
    });

    it('prevents webhook replay from reverting refunded payment back to completed & validates amount', async () => {
      storedPayment = {
        id: 'pay_1',
        bookingId: mockBookingId,
        razorpayOrderId: 'order_replay_1',
        amount: 1180,
        currency: 'INR',
        status: 'refunded',
      };
      storedBooking.status = 'cancelled';

      const replayBody = {
        event: 'payment.captured',
        payload: {
          payment: {
            entity: {
              id: 'pay_cap_1',
              order_id: 'order_replay_1',
              amount: 118000,
              currency: 'INR',
            },
          },
        },
      };
      const validSig = crypto
        .createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET)
        .update(JSON.stringify(replayBody))
        .digest('hex');

      const replayRes = await client({
        method: 'POST',
        url: '/api/v1/payments/webhook',
        headers: { 'x-razorpay-signature': validSig },
        body: replayBody,
      });
      assert.equal(replayRes.status, 200);
      assert.equal(storedPayment.status, 'refunded');
      assert.equal(storedBooking.status, 'cancelled');

      const mismatchBody = {
        event: 'payment.captured',
        payload: {
          payment: {
            entity: {
              id: 'pay_cap_2',
              order_id: 'order_replay_1',
              amount: 100, // Wrong amount (₹1 instead of ₹1180)
              currency: 'INR',
            },
          },
        },
      };
      const mismatchSig = crypto
        .createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET)
        .update(JSON.stringify(mismatchBody))
        .digest('hex');

      const mismatchRes = await client({
        method: 'POST',
        url: '/api/v1/payments/webhook',
        headers: { 'x-razorpay-signature': mismatchSig },
        body: mismatchBody,
      });
      assert.equal(mismatchRes.status, 400);
      assert.equal(mismatchRes.body.error?.code, 'WEBHOOK_AMOUNT_MISMATCH');
    });
  });
});
