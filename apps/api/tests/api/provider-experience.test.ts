process.env.NODE_ENV = 'test';
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import app from '../../src/index';
import { createTestClient } from '../helpers/test-client';
import { prisma } from '../../src/config/prisma';
import {
  TEST_PROVIDER,
  providerAuthHeader,
  generateTestAccessToken,
} from '../helpers/auth-helper';

const client = createTestClient(app);

describe('Phase 4: Provider Experience APIs (Bookings Lifecycle, Analytics & Profile)', () => {
  const originalBookingFindUnique = prisma.booking.findUnique;
  const originalBookingFindFirst = prisma.booking.findFirst;
  const originalBookingUpdate = prisma.booking.update;
  const originalBookingFindMany = prisma.booking.findMany;
  const originalProviderFindUnique = prisma.provider.findUnique;
  const originalProviderUpdate = prisma.provider.update;
  const originalCategoryFindUnique = prisma.category.findUnique;
  const originalReviewFindMany = prisma.review.findMany;
  const originalMessageCount = prisma.message.count;
  const originalNotificationCreate = prisma.notification.create;
  const originalTransaction = prisma.$transaction;
  const originalQueryRaw = prisma.$queryRaw;

  let currentBookingStatus = 'pending';

  beforeEach(() => {
    currentBookingStatus = 'pending';

    prisma.$queryRaw = (async () => [{ pg_advisory_xact_lock: '' }]) as any;
    prisma.$transaction = (async (fn: any) => fn(prisma)) as any;

    prisma.booking.findFirst = (async () => null) as any;

    prisma.booking.findUnique = (async (args: any) => {
      if (args?.where?.id !== 'bkg-prov-1') return null;
      return {
        id: 'bkg-prov-1',
        bookingNumber: 'BW-999111-001',
        customerId: 'usr_cust_01',
        providerId: 'prov_owner_1',
        status: currentBookingStatus,
        startTs: new Date(Date.now() + 86400_000),
        endTs: new Date(Date.now() + 90000_000),
        customerAddress: 'Andheri West, Mumbai',
        heldUntil: null,
        provider: {
          id: 'prov_owner_1',
          userId: TEST_PROVIDER.userId,
          businessName: 'Shree Ganesh Electrical Works',
        },
        service: { title: 'vani electrical service' },
      };
    }) as any;

    prisma.booking.update = (async (args: any) => {
      currentBookingStatus = args.data.status;
      return {
        id: args.where.id,
        status: currentBookingStatus,
      };
    }) as any;

    prisma.notification.create = (async (args: any) => ({
      id: 'notif_1',
      ...args.data,
    })) as any;

    prisma.provider.findUnique = (async (args: any) => {
      if (args?.where?.userId !== TEST_PROVIDER.userId) return null;
      return {
        id: 'prov_owner_1',
        userId: TEST_PROVIDER.userId,
        businessName: 'Shree Ganesh Electrical Works',
        isVerified: false,
        ratingAverage: 4.8,
        ratingCount: 1,
      };
    }) as any;

    prisma.provider.update = (async (args: any) => ({
      id: args.where.id,
      businessName: args.data.businessName || 'Shree Ganesh Electrical Works',
      isVerified: false,
      user: { avatarUrl: 'https://example.com/photo.jpg' },
    })) as any;

    prisma.category.findUnique = (async (args: any) =>
      args?.where?.id === '11111111-1111-4111-8111-111111111111'
        ? { id: args.where.id, name: 'Electrical' }
        : null) as any;

    prisma.booking.findMany = (async () => [
      {
        id: 'b1',
        totalAmount: 299,
        status: 'confirmed',
        startTs: new Date(),
        createdAt: new Date(),
        customerAddress: 'Andheri West, Mumbai',
        customerId: 'c1',
        service: { id: 's1', title: 'vani electrical service' },
        payment: null,
      },
      {
        id: 'b2',
        totalAmount: 500,
        status: 'completed',
        startTs: new Date(Date.now() + 86400000),
        createdAt: new Date(),
        customerAddress: 'Bandra West, Mumbai',
        customerId: 'c2',
        service: { id: 's1', title: 'vani electrical service' },
        payment: { status: 'completed', amount: 500 },
      },
    ]) as any;

    prisma.review.findMany = (async () => [{ rating: 5, createdAt: new Date() }]) as any;
    prisma.message.count = (async () => 3) as any;
  });

  afterEach(() => {
    prisma.booking.findUnique = originalBookingFindUnique;
    prisma.booking.findFirst = originalBookingFindFirst;
    prisma.booking.update = originalBookingUpdate;
    prisma.booking.findMany = originalBookingFindMany;
    prisma.provider.findUnique = originalProviderFindUnique;
    prisma.provider.update = originalProviderUpdate;
    prisma.category.findUnique = originalCategoryFindUnique;
    prisma.review.findMany = originalReviewFindMany;
    prisma.message.count = originalMessageCount;
    prisma.notification.create = originalNotificationCreate;
    prisma.$transaction = originalTransaction;
    prisma.$queryRaw = originalQueryRaw;
  });

  it('enforces provider booking ownership and valid status transitions (accept -> start -> complete)', async () => {
    const otherProvToken = generateTestAccessToken({
      userId: 'usr_other_provider',
      email: 'otherprov@example.com',
      role: 'PROVIDER',
    });

    const forbiddenRes = await client({
      method: 'POST',
      url: '/api/v1/bookings/bkg-prov-1/accept',
      headers: { Authorization: `Bearer ${otherProvToken}` },
    });
    assert.equal(forbiddenRes.status, 403);

    const acceptRes = await client({
      method: 'POST',
      url: '/api/v1/bookings/bkg-prov-1/accept',
      headers: providerAuthHeader(),
    });
    assert.equal(acceptRes.status, 200);
    assert.equal(acceptRes.body.data.status, 'confirmed');

    const startRes = await client({
      method: 'POST',
      url: '/api/v1/bookings/bkg-prov-1/start',
      headers: providerAuthHeader(),
    });
    assert.equal(startRes.status, 200);
    assert.equal(startRes.body.data.status, 'in_progress');

    const completeRes = await client({
      method: 'POST',
      url: '/api/v1/bookings/bkg-prov-1/complete',
      headers: providerAuthHeader(),
    });
    assert.equal(completeRes.status, 200);
    assert.equal(completeRes.body.data.status, 'completed');

    const invalidRetry = await client({
      method: 'POST',
      url: '/api/v1/bookings/bkg-prov-1/accept',
      headers: providerAuthHeader(),
    });
    assert.equal(invalidRetry.status, 400);
  });

  it('GET /api/v1/providers/me/analytics distinguishes totalBookingValue from collectedPayments', async () => {
    const res = await client({
      method: 'GET',
      url: '/api/v1/providers/me/analytics',
      headers: providerAuthHeader(),
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.data.kpis.totalBookingValue, 799);
    assert.equal(res.body.data.kpis.collectedPayments, 500);
    assert.equal(res.body.data.kpis.pendingPaymentAmount, 299);
    assert.equal(res.body.data.kpis.unreadMessagesCount, 3);
    assert.equal(res.body.data.servicePerformance[0].bookingsCount, 2);
  });

  it('PUT /api/v1/providers/me never lets provider self-verify, flattens avatarUrl, and validates categoryId', async () => {
    const res = await client({
      method: 'PUT',
      url: '/api/v1/providers/me',
      headers: providerAuthHeader(),
      body: {
        businessName: 'Shree Ganesh Electrical Works',
        isVerified: true,
      },
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.data.isVerified, false);
    assert.equal(res.body.data.avatarUrl, 'https://example.com/photo.jpg');

    const badCategoryRes = await client({
      method: 'PUT',
      url: '/api/v1/providers/me',
      headers: providerAuthHeader(),
      body: {
        categoryId: '99999999-9999-4999-8999-999999999999',
      },
    });
    assert.equal(badCategoryRes.status, 404);
    assert.equal(badCategoryRes.body.error?.code, 'CATEGORY_NOT_FOUND');
  });
});
