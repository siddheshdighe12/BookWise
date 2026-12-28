process.env.NODE_ENV = 'test';
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import app from '../../src/index';
import { createTestClient } from '../helpers/test-client';
import { prisma } from '../../src/config/prisma';
import {
  customerAuthHeader,
  customer2AuthHeader,
  TEST_CUSTOMER,
  TEST_CUSTOMER_2,
} from '../helpers/auth-helper';

const client = createTestClient(app);

describe('Insecure Direct Object Reference (IDOR) Security Tests', () => {
  const originalBookingFindUnique = prisma.booking.findUnique;
  const originalNotificationUpdateMany = prisma.notification.updateMany;
  const originalTransaction = prisma.$transaction;
  const originalQueryRaw = prisma.$queryRaw;

  // Mock booking that strictly belongs to TEST_CUSTOMER_2
  const mockCustomer2Booking: any = {
    id: 'bkg_cust2_target_123',
    bookingNumber: 'BW-123456-789',
    customerId: TEST_CUSTOMER_2.userId,
    providerId: 'prov_999999999999',
    serviceId: 'srv_999999999999',
    status: 'confirmed',
    startTs: new Date(Date.now() + 86400000),
    endTs: new Date(Date.now() + 90000000),
    totalAmount: 1500,
    customerAddress: 'Flat 101, Bandra, Mumbai',
    service: {
      id: 'srv_999999999999',
      title: 'Deep Home Cleaning',
      price: 1500,
    },
    provider: {
      id: 'prov_999999999999',
      userId: 'usr_prov_different_user',
      businessName: 'Super Cleaners',
      address: 'Dadar, Mumbai',
      city: 'Mumbai',
      ratingAverage: 4.8,
      user: {
        id: 'usr_prov_different_user',
        email: 'provider.super@clean.in',
        name: 'Provider User',
      },
    },
    customer: {
      id: TEST_CUSTOMER_2.userId,
      name: 'Victim Customer',
      phone: '+919876543210',
      email: TEST_CUSTOMER_2.email,
    },
    payment: null,
    review: null,
  };

  before(() => {
    // Intercept prisma.booking.findUnique to simulate Customer 2's booking in memory
    prisma.booking.findUnique = (async (args: any) => {
      if (args.where?.id === mockCustomer2Booking.id) {
        return mockCustomer2Booking;
      }
      return null;
    }) as any;

    // Intercept notification updates
    prisma.notification.updateMany = (async (args: any) => {
      if (args.where?.userId === TEST_CUSTOMER.userId && args.where?.id === 'notif_belonging_to_cust_2') {
        return { count: 0 };
      }
      return { count: 1 };
    }) as any;

    prisma.$queryRaw = (async () => [{ pg_advisory_xact_lock: '' }]) as any;
    prisma.$transaction = (async (fn: any) => fn(prisma)) as any;
  });

  after(() => {
    prisma.booking.findUnique = originalBookingFindUnique;
    prisma.notification.updateMany = originalNotificationUpdateMany;
    prisma.$transaction = originalTransaction;
    prisma.$queryRaw = originalQueryRaw;
  });

  describe('Booking IDOR Safeguards', () => {
    it('should reject Customer 1 attempting to view Customer 2 booking details with 403 FORBIDDEN', async () => {
      const res = await client({
        method: 'GET',
        url: `/api/v1/bookings/${mockCustomer2Booking.id}`,
        headers: customerAuthHeader(), // Auth as Customer 1
      });

      assert.equal(res.status, 403);
      assert.equal(res.body.success, false);
      assert.equal(res.body.error?.code, 'FORBIDDEN');
    });

    it('should allow Customer 2 to view their own booking details', async () => {
      const res = await client({
        method: 'GET',
        url: `/api/v1/bookings/${mockCustomer2Booking.id}`,
        headers: customer2AuthHeader(), // Auth as Customer 2
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data?.id, mockCustomer2Booking.id);
    });

    it('should reject Customer 1 attempting to cancel Customer 2 booking with 403 FORBIDDEN', async () => {
      const res = await client({
        method: 'POST',
        url: `/api/v1/bookings/${mockCustomer2Booking.id}/cancel`,
        headers: customerAuthHeader(), // Auth as Customer 1
        body: {
          reason: 'Malicious cancellation attempt',
        },
      });

      assert.equal(res.status, 403);
      assert.equal(res.body.success, false);
      assert.equal(res.body.error?.code, 'FORBIDDEN');
    });
  });

  describe('Chat Conversation IDOR Safeguards', () => {
    it('should reject Customer 1 attempting to read Customer 2 chat thread with 403 FORBIDDEN', async () => {
      const res = await client({
        method: 'GET',
        url: `/api/v1/chat/${mockCustomer2Booking.id}/messages`,
        headers: customerAuthHeader(), // Auth as Customer 1
      });

      assert.equal(res.status, 403);
      assert.equal(res.body.success, false);
      assert.ok(res.body.error?.message?.toLowerCase().includes('denied'));
    });

    it('should reject Customer 1 attempting to post messages in Customer 2 booking thread with 403 FORBIDDEN', async () => {
      const res = await client({
        method: 'POST',
        url: `/api/v1/chat/${mockCustomer2Booking.id}/messages`,
        headers: customerAuthHeader(), // Auth as Customer 1
        body: {
          content: 'Hello from unauthorized third party',
        },
      });

      assert.equal(res.status, 403);
      assert.equal(res.body.success, false);
      assert.ok(res.body.error?.message?.toLowerCase().includes('not authorized'));
    });
  });

  describe('Notification IDOR Safeguards', () => {
    it('should return 404 when Customer 1 attempts to mark Customer 2 notification as read', async () => {
      const res = await client({
        method: 'PATCH',
        url: '/api/v1/notifications/notif_belonging_to_cust_2/read',
        headers: customerAuthHeader(), // Auth as Customer 1
      });

      assert.equal(res.status, 404);
      assert.equal(res.body.success, false);
    });
  });
});
