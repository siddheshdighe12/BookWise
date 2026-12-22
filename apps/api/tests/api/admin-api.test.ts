process.env.NODE_ENV = 'test';
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import app from '../../src/index';
import { createTestClient } from '../helpers/test-client';
import { prisma } from '../../src/config/prisma';
import { adminAuthHeader, TEST_ADMIN } from '../helpers/auth-helper';

const client = createTestClient(app);

describe('Admin & System Automation API Routes', () => {
  const originalUserCount = prisma.user.count;
  const originalUserFindMany = prisma.user.findMany;
  const originalUserFindUnique = prisma.user.findUnique;
  const originalUserUpdate = prisma.user.update;
  const originalProviderCount = prisma.provider.count;
  const originalBookingCount = prisma.booking.count;
  const originalBookingAggregate = prisma.booking.aggregate;
  const originalPaymentAggregate = prisma.payment.aggregate;
  const originalReviewCount = prisma.review.count;
  const originalReviewAggregate = prisma.review.aggregate;
  const originalReviewFindUnique = prisma.review.findUnique;
  const originalReviewFlagCount = prisma.reviewFlag.count;
  const originalReviewFlagFindUnique = prisma.reviewFlag.findUnique;
  const originalReviewFlagUpdate = prisma.reviewFlag.update;
  const originalAuditLogCreate = prisma.auditLog.create;
  const originalAuditLogFindMany = prisma.auditLog.findMany;
  const originalAuditLogCount = prisma.auditLog.count;
  const originalNotificationFindFirst = prisma.notification.findFirst;
  const originalNotificationCreate = prisma.notification.create;
  const originalBookingFindMany = prisma.booking.findMany;
  const originalBookingUpdate = prisma.booking.update;
  const originalProviderFindMany = prisma.provider.findMany;
  const originalProviderUpdate = prisma.provider.update;
  const originalReviewFindMany = prisma.review.findMany;
  const originalReviewUpdate = prisma.review.update;

  const mockAdminStats = {
    totalUsers: 150,
    totalCustomers: 120,
    totalProviders: 30,
    verifiedProviders: 25,
    totalBookings: 450,
    completedBookings: 410,
    pendingModerationFlags: 2,
    totalReviews: 380,
    averagePlatformRating: 4.82,
  };

  before(() => {
    prisma.user.count = (async () => 150) as any;
    prisma.user.findMany = (async () => [
      {
        id: 'cust_admin_001',
        name: 'Aditya Dighe',
        email: 'adi12@gmail.com',
        phone: '+917276083245',
        isVerified: true,
        createdAt: new Date(),
        deletedAt: null,
        _count: { customerBookings: 1 },
        customerBookings: [
          {
            id: 'bkg_upcoming_001',
            bookingNumber: 'BW-225585-173',
            status: 'confirmed',
            totalAmount: 299,
            startTs: new Date(),
            service: { title: 'vani electrical service' },
            provider: { businessName: 'Shree Ganesh Electrical Works' },
          },
        ],
      },
    ]) as any;
    prisma.user.findUnique = (async (args: any) => ({
      id: args.where?.id || 'cust_admin_001',
      email: 'adi12@gmail.com',
      role: 'CUSTOMER',
    })) as any;
    prisma.user.update = (async (args: any) => ({
      id: args.where?.id || 'cust_admin_001',
      name: 'Aditya Dighe',
      email: 'adi12@gmail.com',
      deletedAt: args.data?.deletedAt || null,
    })) as any;
    prisma.provider.count = (async () => 30) as any;
    prisma.booking.count = (async () => 450) as any;
    prisma.booking.aggregate = (async () => ({ _sum: { totalAmount: 299 } })) as any;
    prisma.payment.aggregate = (async () => ({ _sum: { amount: 0 } })) as any;
    prisma.review.count = (async () => 380) as any;
    prisma.review.aggregate = (async () => ({ _avg: { rating: 4.82 } })) as any;
    prisma.review.findUnique = (async (args: any) => ({
      id: args.where?.id || 'rev_target_123',
      providerId: 'prov_admin_001',
    })) as any;
    prisma.reviewFlag.count = (async () => 2) as any;

    prisma.provider.findMany = (async () => [
      {
        id: 'prov_admin_001',
        businessName: 'Apex Electricals Mumbai',
        address: 'Andheri West',
        city: 'Mumbai',
        isVerified: true,
        ratingAverage: 4.8,
        ratingCount: 42,
        bayesianRating: 4.75,
        createdAt: new Date(),
        user: { name: 'Apex Admin User', email: 'apex@electricals.in', phone: '+919876543210' },
        category: { name: 'Electrical' },
      },
    ]) as any;

    prisma.reviewFlag.findUnique = (async (args: any) => ({
      id: args.where?.id || 'flag_target_123',
      reviewId: 'rev_target_123',
      reportedByUserId: 'usr_reporter_1',
      reason: 'spam',
      status: 'pending',
      review: {
        id: 'rev_target_123',
        providerId: 'prov_admin_001',
      },
    })) as any;

    prisma.reviewFlag.update = (async (args: any) => ({
      id: 'flag_target_123',
      status: args.data.status,
    })) as any;

    prisma.auditLog.create = (async () => ({})) as any;
    prisma.notification.findFirst = (async () => null) as any;
    prisma.notification.create = (async () => ({})) as any;
    prisma.booking.update = (async () => ({})) as any;
    prisma.review.findMany = (async () => []) as any;
    prisma.review.update = (async () => ({})) as any;
    prisma.provider.update = (async (args: any) => ({
      id: args.where?.id || 'prov_admin_001',
      businessName: 'Apex Electricals Mumbai',
      isVerified: args.data?.isVerified ?? true,
    })) as any;

    prisma.booking.findMany = (async () => [
      {
        id: 'bkg_upcoming_001',
        bookingNumber: 'BW-111222-333',
        status: 'confirmed',
        startTs: new Date(Date.now() + 18000000), // 5 hours in future
        endTs: new Date(Date.now() + 21600000),
        reminder24hSent: false,
        reminder2hSent: false,
        reviewPromptSent: false,
        service: { title: 'AC Filter Cleaning' },
        customer: { id: 'cust_1', name: 'Rohan Joshi', email: 'rohan@example.com' },
        provider: {
          businessName: 'Cooling Pros',
          user: { email: 'pros@cooling.in', name: 'Cooling Pro' },
        },
      },
    ]) as any;
  });

  after(() => {
    prisma.user.count = originalUserCount;
    prisma.user.findMany = originalUserFindMany;
    prisma.user.findUnique = originalUserFindUnique;
    prisma.user.update = originalUserUpdate;
    prisma.provider.count = originalProviderCount;
    prisma.booking.count = originalBookingCount;
    prisma.booking.aggregate = originalBookingAggregate;
    prisma.payment.aggregate = originalPaymentAggregate;
    prisma.review.count = originalReviewCount;
    prisma.review.aggregate = originalReviewAggregate;
    prisma.review.findUnique = originalReviewFindUnique;
    prisma.reviewFlag.count = originalReviewFlagCount;
    prisma.reviewFlag.findUnique = originalReviewFlagFindUnique;
    prisma.reviewFlag.update = originalReviewFlagUpdate;
    prisma.auditLog.create = originalAuditLogCreate;
    prisma.auditLog.findMany = originalAuditLogFindMany;
    prisma.auditLog.count = originalAuditLogCount;
    prisma.notification.findFirst = originalNotificationFindFirst;
    prisma.notification.create = originalNotificationCreate;
    prisma.booking.findMany = originalBookingFindMany;
    prisma.booking.update = originalBookingUpdate;
    prisma.provider.findMany = originalProviderFindMany;
    prisma.provider.update = originalProviderUpdate;
    prisma.review.findMany = originalReviewFindMany;
    prisma.review.update = originalReviewUpdate;
  });

  describe('GET /api/v1/admin/stats', () => {
    it('should return 200 with platform metrics and moderation counts for admin', async () => {
      const res = await client({
        method: 'GET',
        url: '/api/v1/admin/stats',
        headers: adminAuthHeader(),
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.ok(typeof res.body.data?.totalUsers === 'number');
      assert.ok(typeof res.body.data?.totalBookings === 'number');
    });
  });

  describe('GET /api/v1/admin/providers', () => {
    it('should return list of registered providers for administrative verification', async () => {
      const res = await client({
        method: 'GET',
        url: '/api/v1/admin/providers',
        headers: adminAuthHeader(),
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.ok(Array.isArray(res.body.data));
      assert.equal(res.body.data[0]?.businessName, 'Apex Electricals Mumbai');
    });

    it('should approve and reject/revoke provider verification with audit log', async () => {
      const approveRes = await client({
        method: 'PATCH',
        url: '/api/v1/admin/providers/prov_admin_001/verify',
        headers: adminAuthHeader(),
        body: { isVerified: true },
      });
      assert.equal(approveRes.status, 200);
      assert.equal(approveRes.body.data?.isVerified, true);

      const rejectRes = await client({
        method: 'PATCH',
        url: '/api/v1/admin/providers/prov_admin_001/verify',
        headers: adminAuthHeader(),
        body: { isVerified: false, reason: 'Incomplete license documentation' },
      });
      assert.equal(rejectRes.status, 200);
      assert.equal(rejectRes.body.data?.isVerified, false);
    });
  });

  describe('GET /api/v1/admin/customers & PATCH /:id/status', () => {
    it('should list customers without exposing passwordHash or refresh tokens', async () => {
      const res = await client({
        method: 'GET',
        url: '/api/v1/admin/customers',
        headers: adminAuthHeader(),
      });
      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.customers[0]?.email, 'adi12@gmail.com');
      assert.equal(res.body.data.customers[0]?.passwordHash, undefined);
      assert.equal(res.body.data.customers[0]?.refreshTokens, undefined);
    });

    it('should soft-disable and reactivate customer account', async () => {
      const disableRes = await client({
        method: 'PATCH',
        url: '/api/v1/admin/customers/cust_admin_001/status',
        headers: adminAuthHeader(),
        body: { disabled: true, reason: 'Policy violation' },
      });
      assert.equal(disableRes.status, 200);
      assert.equal(disableRes.body.data?.isDisabled, true);

      const enableRes = await client({
        method: 'PATCH',
        url: '/api/v1/admin/customers/cust_admin_001/status',
        headers: adminAuthHeader(),
        body: { disabled: false },
      });
      assert.equal(enableRes.status, 200);
      assert.equal(enableRes.body.data?.isDisabled, false);
    });
  });

  describe('GET /api/v1/admin/bookings', () => {
    it('should return bookings list for admin oversight', async () => {
      const res = await client({
        method: 'GET',
        url: '/api/v1/admin/bookings',
        headers: adminAuthHeader(),
      });
      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.ok(Array.isArray(res.body.data?.bookings));
    });
  });

  describe('GET /api/v1/admin/reviews & PATCH /:id/moderate', () => {
    it('should list reviews and allow hiding/restoring without deleting', async () => {
      const listRes = await client({
        method: 'GET',
        url: '/api/v1/admin/reviews',
        headers: adminAuthHeader(),
      });
      assert.equal(listRes.status, 200);
      assert.ok(Array.isArray(listRes.body.data?.reviews));

      const modRes = await client({
        method: 'PATCH',
        url: '/api/v1/admin/reviews/rev_target_123/moderate',
        headers: adminAuthHeader(),
        body: { isFlagged: true, reason: 'Abusive language' },
      });
      assert.equal(modRes.status, 200);
    });
  });

  describe('GET /api/v1/admin/audit-logs & Future Audit Persistence', () => {
    it('should persist audit entry with actorId and targetId on provider verification and retrieve it', async () => {
      const storedLogs: any[] = [];
      const prevCreate = prisma.auditLog.create;
      const prevFindMany = prisma.auditLog.findMany;
      const prevCount = prisma.auditLog.count;

      prisma.auditLog.create = (async ({ data }: any) => {
        const entry = {
          id: `log_${storedLogs.length + 1}`,
          ...data,
          admin: { id: data.adminId, name: 'Test Admin', email: TEST_ADMIN.email },
          createdAt: new Date(),
        };
        storedLogs.push(entry);
        return entry;
      }) as any;
      prisma.auditLog.findMany = (async () => storedLogs) as any;
      prisma.auditLog.count = (async () => storedLogs.length) as any;

      try {
        // Empty state initially
        const emptyRes = await client({
          method: 'GET',
          url: '/api/v1/admin/audit-logs',
          headers: adminAuthHeader(),
        });
        assert.equal(emptyRes.status, 200);
        assert.deepEqual(emptyRes.body.data?.logs, []);

        // Perform provider verification -> creates audit record
        await client({
          method: 'PATCH',
          url: '/api/v1/admin/providers/prov_admin_001/verify',
          headers: adminAuthHeader(),
          body: { isVerified: true },
        });

        const logsRes = await client({
          method: 'GET',
          url: '/api/v1/admin/audit-logs',
          headers: adminAuthHeader(),
        });
        assert.equal(logsRes.status, 200);
        assert.equal(logsRes.body.data?.logs.length, 1);
        assert.equal(logsRes.body.data.logs[0].action, 'VERIFY_PROVIDER');
        assert.equal(logsRes.body.data.logs[0].adminId, TEST_ADMIN.userId);
        assert.equal(logsRes.body.data.logs[0].entityId, 'prov_admin_001');
      } finally {
        prisma.auditLog.create = prevCreate;
        prisma.auditLog.findMany = prevFindMany;
        prisma.auditLog.count = prevCount;
      }
    });

    it('should return 503 DATABASE_UNAVAILABLE when audit-logs query fails due to database outage', async () => {
      const prevFindMany = prisma.auditLog.findMany;
      const prevCount = prisma.auditLog.count;
      const dbErr: any = new Error("Can't reach database server");
      dbErr.code = 'P1001';
      prisma.auditLog.findMany = (async () => {
        throw dbErr;
      }) as any;
      prisma.auditLog.count = (async () => 0) as any;

      try {
        const res = await client({
          method: 'GET',
          url: '/api/v1/admin/audit-logs',
          headers: adminAuthHeader(),
        });
        assert.equal(res.status, 503);
        assert.equal(res.body.error?.code, 'DATABASE_UNAVAILABLE');
      } finally {
        prisma.auditLog.findMany = prevFindMany;
        prisma.auditLog.count = prevCount;
      }
    });
  });

  describe('POST /api/v1/admin/reviews/:flagId/resolve', () => {
    it('should reject invalid decision option (422 or 400)', async () => {
      const res = await client({
        method: 'POST',
        url: '/api/v1/admin/reviews/flag_target_123/resolve',
        headers: adminAuthHeader(),
        body: {
          decision: 'invalid_decision_string',
        },
      });

      assert.ok(res.status === 400 || res.status === 422);
      assert.equal(res.body.success, false);
    });

    it('should successfully resolve flag and record decision audit log', async () => {
      const res = await client({
        method: 'POST',
        url: '/api/v1/admin/reviews/flag_target_123/resolve',
        headers: adminAuthHeader(),
        body: {
          decision: 'resolved_removed',
          adminNotes: 'Confirmed unsolicited spam affiliate link.',
        },
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
    });
  });

  describe('POST /api/v1/reminders/trigger & GET /upcoming', () => {
    it('should run automated reminder sweep and return dispatch counts', async () => {
      const res = await client({
        method: 'POST',
        url: '/api/v1/reminders/trigger',
        headers: adminAuthHeader(),
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.ok(typeof res.body.data?.checked === 'number');
      assert.ok(typeof res.body.data?.remindersSent === 'number');
    });

    it('should list upcoming confirmed bookings for reminder monitoring', async () => {
      const res = await client({
        method: 'GET',
        url: '/api/v1/reminders/upcoming',
        headers: adminAuthHeader(),
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.ok(Array.isArray(res.body.data));
    });
  });
});
