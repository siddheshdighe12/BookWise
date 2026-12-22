process.env.NODE_ENV = 'test';
import { describe, it, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import app from '../../src/index';
import { env } from '../../src/config/env';
import { createTestClient } from '../helpers/test-client';
import { prisma } from '../../src/config/prisma';
import { customerAuthHeader, TEST_CUSTOMER } from '../helpers/auth-helper';
import { createRateLimiter } from '../../src/middlewares/rateLimit';
import { errorHandler } from '../../src/middlewares/errorHandler';
import { socketAuthMiddleware } from '../../src/modules/chat/chat.socket';

const client = createTestClient(app);

describe('Phase 5 Production Security & Hardening Tests', () => {
  const originalBookingFindUnique = prisma.booking.findUnique;
  const originalPaymentUpdateMany = prisma.payment.updateMany;
  const originalEnvNodeEnv = process.env.NODE_ENV;
  const originalRazorpayKeyId = env.RAZORPAY_KEY_ID;
  const originalRazorpaySecret = env.RAZORPAY_KEY_SECRET;
  const originalWebhookSecret = env.RAZORPAY_WEBHOOK_SECRET;

  const mockBooking: any = {
    id: 'bkg_sec_pay_001',
    bookingNumber: 'BW-777888-111',
    customerId: TEST_CUSTOMER.userId,
    providerId: 'prov_sec_001',
    serviceId: 'srv_sec_001',
    status: 'pending',
    totalAmount: 500,
    service: { id: 'srv_sec_001', title: 'Circuit Check' },
    provider: { id: 'prov_sec_001', businessName: 'SafeSpark Electricals' },
    payment: null,
  };

  before(() => {
    prisma.booking.findUnique = (async (args: any) => {
      if (args?.where?.id === mockBooking.id) {
        return { ...mockBooking };
      }
      return null;
    }) as any;

    prisma.payment.updateMany = (async () => ({ count: 1 })) as any;
  });

  afterEach(() => {
    process.env.NODE_ENV = 'test';
    env.RAZORPAY_KEY_ID = originalRazorpayKeyId;
    env.RAZORPAY_KEY_SECRET = originalRazorpaySecret;
    env.RAZORPAY_WEBHOOK_SECRET = originalWebhookSecret;
    mockBooking.status = 'pending';
  });

  after(() => {
    process.env.NODE_ENV = originalEnvNodeEnv;
    prisma.booking.findUnique = originalBookingFindUnique;
    prisma.payment.updateMany = originalPaymentUpdateMany;
  });

  it('rejects demo_sig_ payment bypass in production even with live-looking Razorpay secret', async () => {
    process.env.NODE_ENV = 'production';
    env.RAZORPAY_KEY_ID = 'rzp_live_real_merchant_key';
    env.RAZORPAY_KEY_SECRET = 'live_real_secret_key_production_98765';

    const res = await client({
      method: 'POST',
      url: '/api/v1/payments/verify',
      headers: customerAuthHeader(),
      body: {
        bookingId: mockBooking.id,
        razorpayOrderId: 'order_real_123',
        razorpayPaymentId: 'pay_real_456',
        razorpaySignature: 'demo_sig_bypass_attempt',
      },
    });

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
    assert.equal(res.body.error?.code, 'PAYMENT_VERIFICATION_FAILED');
  });

  it('blocks /payments/create-order in production when demo Razorpay credentials are present', async () => {
    process.env.NODE_ENV = 'production';

    const res = await client({
      method: 'POST',
      url: '/api/v1/payments/create-order',
      headers: customerAuthHeader(),
      body: { bookingId: mockBooking.id },
    });

    assert.equal(res.status, 503);
    assert.equal(res.body.error?.code, 'PAYMENTS_NOT_CONFIGURED');
  });

  it('blocks /payments/verify in test mode when given an invalid non-demo signature', async () => {
    const res = await client({
      method: 'POST',
      url: '/api/v1/payments/verify',
      headers: customerAuthHeader(),
      body: {
        bookingId: mockBooking.id,
        razorpayOrderId: 'order_123',
        razorpayPaymentId: 'pay_456',
        razorpaySignature: 'invalid_forged_hex_signature',
      },
    });

    assert.equal(res.status, 400);
    assert.equal(res.body.error?.code, 'PAYMENT_VERIFICATION_FAILED');
  });

  it('rejects missing or invalid Razorpay webhook signatures in production', async () => {
    process.env.NODE_ENV = 'production';
    env.RAZORPAY_WEBHOOK_SECRET = 'live_webhook_secret_production_12345';

    const missingSigRes = await client({
      method: 'POST',
      url: '/api/v1/payments/webhook',
      body: { event: 'payment.captured', payload: {} },
    });
    assert.equal(missingSigRes.status, 400);
    assert.equal(missingSigRes.body.error?.code, 'INVALID_WEBHOOK_SIGNATURE');

    const badSigRes = await client({
      method: 'POST',
      url: '/api/v1/payments/webhook',
      headers: { 'x-razorpay-signature': 'wrong_sig' },
      body: { event: 'payment.captured', payload: {} },
    });
    assert.equal(badSigRes.status, 400);
    assert.equal(badSigRes.body.error?.code, 'INVALID_WEBHOOK_SIGNATURE');
  });

  it('rejects payment initiation for cancelled bookings', async () => {
    mockBooking.status = 'cancelled';
    const res = await client({
      method: 'POST',
      url: '/api/v1/payments/create-order',
      headers: customerAuthHeader(),
      body: { bookingId: mockBooking.id },
    });

    assert.equal(res.status, 400);
    assert.equal(res.body.error?.code, 'INVALID_BOOKING_STATUS');
  });

  it('enforces sliding-window rate limits with 429 RATE_LIMIT_EXCEEDED and Retry-After', async () => {
    const testApp = express();
    const limiter = createRateLimiter({
      windowMs: 60_000,
      maxRequests: 2,
      keyPrefix: 'sec_test',
    });
    testApp.get('/limited', limiter, (_req, res) => res.json({ ok: true }));

    const testClient = createTestClient(testApp);
    const r1 = await testClient({
      method: 'GET',
      url: '/limited',
      headers: { 'x-enforce-rate-limit': 'true' },
    });
    const r2 = await testClient({
      method: 'GET',
      url: '/limited',
      headers: { 'x-enforce-rate-limit': 'true' },
    });
    const r3 = await testClient({
      method: 'GET',
      url: '/limited',
      headers: { 'x-enforce-rate-limit': 'true' },
    });

    assert.equal(r1.status, 200);
    assert.equal(r2.status, 200);
    assert.equal(r3.status, 429);
    assert.equal(r3.body.error?.code, 'RATE_LIMIT_EXCEEDED');
    assert.ok(r3.headers['retry-after']);
  });

  it('masks raw internal error messages on HTTP 500 in production', async () => {
    process.env.NODE_ENV = 'production';
    const errApp = express();
    errApp.get('/boom', (_req, _res, next) => {
      next(new Error('SENSITIVE_DB_SCHEMA_LEAK_COLUMN_X'));
    });
    errApp.use(errorHandler);

    const errClient = createTestClient(errApp);
    const res = await errClient({ method: 'GET', url: '/boom' });

    assert.equal(res.status, 500);
    assert.equal(res.body.error?.code, 'INTERNAL_SERVER_ERROR');
    assert.equal(res.body.error?.message, 'An unexpected internal server error occurred');
    assert.ok(!JSON.stringify(res.body).includes('SENSITIVE_DB_SCHEMA_LEAK'));
  });

  it('rejects unauthenticated Socket.IO connections in socketAuthMiddleware', () => {
    let receivedErr: Error | undefined;
    const fakeSocket: any = {
      handshake: { auth: {}, headers: {} },
    };
    socketAuthMiddleware(fakeSocket, (err) => {
      receivedErr = err;
    });
    assert.ok(receivedErr instanceof Error);
    assert.equal(receivedErr?.message, 'Authentication token required');
  });
});
