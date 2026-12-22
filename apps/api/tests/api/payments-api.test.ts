process.env.NODE_ENV = 'test';
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import app from '../../src/index';
import { createTestClient } from '../helpers/test-client';
import { prisma } from '../../src/config/prisma';
import { env } from '../../src/config/env';
import { customerAuthHeader, TEST_CUSTOMER } from '../helpers/auth-helper';

const client = createTestClient(app);

describe('Payments & GST Invoicing API Routes (/api/v1/payments)', () => {
  const originalBookingFindUnique = prisma.booking.findUnique;
  const originalPaymentUpsert = prisma.payment.upsert;
  const originalPaymentUpdate = prisma.payment.update;
  const originalPaymentUpdateMany = prisma.payment.updateMany;
  const originalBookingUpdate = prisma.booking.update;
  const originalTransaction = prisma.$transaction;

  const mockBookingId = 'bkg_pay_test_001';
  const mockBooking: any = {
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
  };

  before(() => {
    prisma.booking.findUnique = (async (args: any) => {
      if (args.where?.id === mockBookingId) {
        return mockBooking;
      }
      return null;
    }) as any;

    prisma.payment.upsert = (async (args: any) => ({
      id: 'pay_rec_001',
      bookingId: mockBookingId,
      amount: 1180,
      currency: 'INR',
      status: 'pending',
      razorpayOrderId: 'order_test_12345',
      ...args.create,
    })) as any;

    prisma.payment.update = (async (args: any) => ({
      id: 'pay_rec_001',
      bookingId: mockBookingId,
      amount: 1180,
      currency: 'INR',
      status: args.data.status,
      ...args.data,
    })) as any;

    prisma.payment.updateMany = (async () => ({ count: 1 })) as any;
    prisma.booking.update = (async () => ({})) as any;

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

  after(() => {
    prisma.booking.findUnique = originalBookingFindUnique;
    prisma.payment.upsert = originalPaymentUpsert;
    prisma.payment.update = originalPaymentUpdate;
    prisma.payment.updateMany = originalPaymentUpdateMany;
    prisma.booking.update = originalBookingUpdate;
    prisma.$transaction = originalTransaction;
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
});
