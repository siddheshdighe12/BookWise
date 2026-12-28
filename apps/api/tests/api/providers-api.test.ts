process.env.NODE_ENV = 'test';
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import app from '../../src/index';
import { createTestClient } from '../helpers/test-client';
import { prisma } from '../../src/config/prisma';
import { generateTestAccessToken } from '../helpers/auth-helper';

const client = createTestClient(app);

describe('Providers & Availability API Routes (/api/v1/providers)', () => {
  const originalProviderFindMany = prisma.provider.findMany;
  const originalProviderFindUnique = prisma.provider.findUnique;
  const originalProviderFindFirst = prisma.provider.findFirst;
  const originalProviderCount = prisma.provider.count;
  const originalAvailabilityRuleFindMany = prisma.availabilityRule.findMany;
  const originalAvailabilityExceptionFindMany = prisma.availabilityException.findMany;
  const originalBookingFindMany = prisma.booking.findMany;
  const originalServiceFindMany = prisma.service.findMany;

  const mockProvider = {
    id: 'prov_test_0000000001',
    userId: 'usr_prov_0000000001',
    businessName: 'Apex Electricals Mumbai',
    bio: 'Professional certified electrician with over 10 years experience across Mumbai.',
    categoryId: 'cat_electrical_123',
    address: 'Shop 12, Link Road, Andheri West',
    city: 'Mumbai',
    state: 'Maharashtra',
    postalCode: '400053',
    latitude: 19.1363,
    longitude: 72.8277,
    serviceRadiusKm: 15,
    hourlyRate: 500,
    ratingAverage: 4.85,
    ratingCount: 42,
    bayesianRating: 4.80,
    isVerified: true,
    category: {
      id: 'cat_electrical_123',
      name: 'Electrical',
      slug: 'electrical',
    },
    services: [
      {
        id: 'srv_fan_repair_123',
        providerId: 'prov_test_0000000001',
        title: 'Ceiling Fan Installation & Repair',
        description: 'Standard and decorative ceiling fan repair and mounting',
        price: 350,
        durationMinutes: 60,
        isActive: true,
      },
    ],
    availabilityRules: [
      {
        id: 'rule_1',
        providerId: 'prov_test_0000000001',
        dayOfWeek: 'MONDAY',
        startTime: '09:00',
        endTime: '17:00',
        slotDurationMinutes: 60,
        isActive: true,
      },
      {
        id: 'rule_2',
        providerId: 'prov_test_0000000001',
        dayOfWeek: 'TUESDAY',
        startTime: '09:00',
        endTime: '17:00',
        slotDurationMinutes: 60,
        isActive: true,
      },
      {
        id: 'rule_3',
        providerId: 'prov_test_0000000001',
        dayOfWeek: 'WEDNESDAY',
        startTime: '09:00',
        endTime: '17:00',
        slotDurationMinutes: 60,
        isActive: true,
      },
      {
        id: 'rule_4',
        providerId: 'prov_test_0000000001',
        dayOfWeek: 'THURSDAY',
        startTime: '09:00',
        endTime: '17:00',
        slotDurationMinutes: 60,
        isActive: true,
      },
      {
        id: 'rule_5',
        providerId: 'prov_test_0000000001',
        dayOfWeek: 'FRIDAY',
        startTime: '09:00',
        endTime: '17:00',
        slotDurationMinutes: 60,
        isActive: true,
      },
    ],
    availabilityExceptions: [],
  };

  before(() => {
    prisma.provider.findMany = (async () => [mockProvider]) as any;
    prisma.provider.count = (async () => 1) as any;
    prisma.provider.findUnique = (async (args: any) => {
      if (args.where?.id === mockProvider.id) {
        return mockProvider;
      }
      return null;
    }) as any;
    prisma.provider.findFirst = (async (args: any) => {
      if (args.where?.id === mockProvider.id && (args.where?.isVerified === undefined || args.where.isVerified === mockProvider.isVerified)) {
        return mockProvider;
      }
      return null;
    }) as any;

    prisma.availabilityRule.findMany = (async () => [
      {
        id: 'rule_1',
        providerId: mockProvider.id,
        dayOfWeek: 'MONDAY',
        startTime: '09:00',
        endTime: '17:00',
        slotDurationMinutes: 60,
        isActive: true,
      },
      {
        id: 'rule_2',
        providerId: mockProvider.id,
        dayOfWeek: 'TUESDAY',
        startTime: '09:00',
        endTime: '17:00',
        slotDurationMinutes: 60,
        isActive: true,
      },
      {
        id: 'rule_3',
        providerId: mockProvider.id,
        dayOfWeek: 'WEDNESDAY',
        startTime: '09:00',
        endTime: '17:00',
        slotDurationMinutes: 60,
        isActive: true,
      },
      {
        id: 'rule_4',
        providerId: mockProvider.id,
        dayOfWeek: 'THURSDAY',
        startTime: '09:00',
        endTime: '17:00',
        slotDurationMinutes: 60,
        isActive: true,
      },
      {
        id: 'rule_5',
        providerId: mockProvider.id,
        dayOfWeek: 'FRIDAY',
        startTime: '09:00',
        endTime: '17:00',
        slotDurationMinutes: 60,
        isActive: true,
      },
    ]) as any;

    prisma.availabilityException.findMany = (async () => []) as any;
    prisma.booking.findMany = (async () => []) as any;
    prisma.service.findMany = (async () => mockProvider.services) as any;
  });

  after(() => {
    prisma.provider.findMany = originalProviderFindMany;
    prisma.provider.findUnique = originalProviderFindUnique;
    prisma.provider.findFirst = originalProviderFindFirst;
    prisma.provider.count = originalProviderCount;
    prisma.availabilityRule.findMany = originalAvailabilityRuleFindMany;
    prisma.availabilityException.findMany = originalAvailabilityExceptionFindMany;
    prisma.booking.findMany = originalBookingFindMany;
    prisma.service.findMany = originalServiceFindMany;
  });

  describe('GET /api/v1/providers (Search & Filters)', () => {
    it('should return paginated list of verified providers', async () => {
      const res = await client({
        method: 'GET',
        url: '/api/v1/providers?page=1&limit=10',
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.ok(Array.isArray(res.body.data?.items));
      assert.equal(res.body.data?.page, 1);
      assert.equal(res.body.data?.limit, 10);
      assert.equal(res.body.data?.items[0]?.businessName, 'Apex Electricals Mumbai');
    });

    it('should support geospatial distance filtering in Mumbai', async () => {
      const res = await client({
        method: 'GET',
        url: '/api/v1/providers?lat=19.1363&lng=72.8277&radiusKm=10&sortBy=nearest',
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.ok(Array.isArray(res.body.data?.items));
      assert.equal(res.body.data?.items[0]?.distanceKm, 0);
    });
  });

  describe('GET /api/v1/providers/:id', () => {
    it('should return provider detail with services and category', async () => {
      const res = await client({
        method: 'GET',
        url: `/api/v1/providers/${mockProvider.id}`,
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data?.id, mockProvider.id);
      assert.equal(res.body.data?.city, 'Mumbai');
      assert.ok(Array.isArray(res.body.data?.services));
    });

    it('should return 404 for nonexistent provider', async () => {
      const res = await client({
        method: 'GET',
        url: '/api/v1/providers/prov_nonexistent_9999999',
      });

      assert.equal(res.status, 404);
      assert.equal(res.body.success, false);
      assert.equal(res.body.error?.code, 'NOT_FOUND');
    });
  });

  describe('GET /api/v1/providers/:id/availability', () => {
    it('should return 422 if date query param is missing or not YYYY-MM-DD', async () => {
      const res = await client({
        method: 'GET',
        url: `/api/v1/providers/${mockProvider.id}/availability?date=invalid-date`,
      });

      assert.equal(res.status, 422);
      assert.equal(res.body.success, false);
      assert.equal(res.body.error?.code, 'VALIDATION_ERROR');
    });

    it('should compute available slots for a given date', async () => {
      // Find a Monday date in the future
      const targetDate = new Date();
      targetDate.setDate(targetDate.getDate() + ((1 + 7 - targetDate.getDay()) % 7 || 7));
      const dateString = targetDate.toISOString().split('T')[0];

      const res = await client({
        method: 'GET',
        url: `/api/v1/providers/${mockProvider.id}/availability?date=${dateString}&durationMinutes=60`,
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.ok(Array.isArray(res.body.data?.slots));
    });
  });

  describe('POST /api/v1/providers/onboard & Provider Verification Security', () => {
    const originalTransaction = prisma.$transaction;
    const originalCategoryFindUnique = prisma.category.findUnique;
    const originalProviderCreate = prisma.provider.create;
    const originalProviderUpdate = prisma.provider.update;
    const originalUserUpdate = prisma.user.update;
    const originalAuditLogCreate = prisma.auditLog.create;

    after(() => {
      prisma.$transaction = originalTransaction;
      prisma.category.findUnique = originalCategoryFindUnique;
      prisma.provider.create = originalProviderCreate;
      prisma.provider.update = originalProviderUpdate;
      prisma.user.update = originalUserUpdate;
      prisma.auditLog.create = originalAuditLogCreate;
    });

    const validCategoryId = '11111111-2222-3333-4444-555555555555';
    const customerToken = generateTestAccessToken({
      userId: 'usr_new_onboard_cust',
      role: 'CUSTOMER',
    });
    const adminToken = generateTestAccessToken({
      userId: 'usr_admin_verifier_01',
      role: 'ADMIN',
    });

    it('should create an unverified provider with isVerified: false upon real onboarding', async () => {
      prisma.provider.findUnique = (async () => null) as any;
      prisma.category.findUnique = (async (args: any) => {
        if (args.where?.id === validCategoryId) {
          return { id: validCategoryId, name: 'Electricians & Wiring', slug: 'electricians' };
        }
        return null;
      }) as any;

      let createdProviderData: any = null;
      prisma.$transaction = (async (args: any) => {
        if (Array.isArray(args)) {
          return [
            {
              id: 'prov_new_unverified_01',
              userId: 'usr_new_onboard_cust',
              businessName: 'Patil Wiring Services',
              categoryId: validCategoryId,
              isVerified: false,
              category: { id: validCategoryId, name: 'Electricians & Wiring' },
            },
            { id: 'usr_new_onboard_cust', role: 'PROVIDER' },
          ];
        }
        return args(prisma);
      }) as any;

      const res = await client({
        method: 'POST',
        url: '/api/v1/providers/onboard',
        headers: { Authorization: `Bearer ${customerToken}` },
        body: {
          businessName: 'Patil Wiring Services',
          bio: 'Specialist residential electrician with 8+ years experience in Mumbai.',
          categoryId: validCategoryId,
          address: 'Shop 5, Link Road, Andheri West',
          city: 'Mumbai',
          state: 'Maharashtra',
          postalCode: '400053',
          latitude: 19.1363,
          longitude: 72.8277,
          hourlyRate: 450,
        },
      });

      assert.equal(res.status, 201);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.isVerified, false, 'Newly registered provider must have isVerified: false');
    });

    it('should reject provider onboarding when categoryId does not exist in the database (404 CATEGORY_NOT_FOUND)', async () => {
      prisma.provider.findUnique = (async () => null) as any;
      prisma.category.findUnique = (async () => null) as any; // No category found

      const res = await client({
        method: 'POST',
        url: '/api/v1/providers/onboard',
        headers: { Authorization: `Bearer ${customerToken}` },
        body: {
          businessName: 'Invented Category Provider',
          bio: 'Skilled technician offering quality services across Mumbai.',
          categoryId: '00000000-0000-0000-0000-000000000000',
          address: 'Shop 1, Main Road, Bandra West',
          postalCode: '400050',
          latitude: 19.0596,
          longitude: 72.8295,
          hourlyRate: 500,
        },
      });

      assert.equal(res.status, 404);
      assert.equal(res.body.success, false);
      assert.equal(res.body.error?.code, 'CATEGORY_NOT_FOUND');
    });

    it('should exclude unverified providers from public search listings', async () => {
      let queriedWhereClause: any = null;
      prisma.provider.findMany = (async (args: any) => {
        queriedWhereClause = args.where;
        return [mockProvider]; // Only verified providers
      }) as any;

      const res = await client({
        method: 'GET',
        url: '/api/v1/providers',
      });

      assert.equal(res.status, 200);
      assert.equal(queriedWhereClause?.isVerified, true, 'Public search must enforce where.isVerified: true');
    });

    it('should allow admin to approve and verify provider, making them visible in public search', async () => {
      let updatedStatus: boolean | null = null;
      prisma.provider.update = (async (args: any) => {
        updatedStatus = args.data.isVerified;
        return {
          id: 'prov_test_0000000001',
          businessName: 'Apex Electricals Mumbai',
          isVerified: args.data.isVerified,
        };
      }) as any;

      prisma.auditLog.create = (async () => ({ id: 'log_1' })) as any;

      const res = await client({
        method: 'PATCH',
        url: '/api/v1/admin/providers/prov_test_0000000001/verify',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: { isVerified: true },
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(updatedStatus, true);
      assert.equal(res.body.data.isVerified, true);
    });

    it('should hide unverified provider availability and services from public visitors and customers while retaining owner and admin access', async () => {
      const unverifiedProv = {
        ...mockProvider,
        id: 'prov_unverified_vis_1',
        userId: 'usr_unverified_owner_1',
        isVerified: false,
      };
      const prevFindUnique = prisma.provider.findUnique;
      prisma.provider.findUnique = (async (args: any) =>
        args?.where?.id === unverifiedProv.id ? unverifiedProv : null) as any;

      const ownerToken = generateTestAccessToken({
        userId: unverifiedProv.userId,
        email: 'unverified.owner@bookwise.in',
        role: 'PROVIDER',
      });
      const futureIstDate = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date(Date.now() + 7 * 86400_000));

      try {
        // Anonymous public visitor -> 404
        const anonAvail = await client({
          method: 'GET',
          url: `/api/v1/providers/${unverifiedProv.id}/availability?date=${futureIstDate}`,
        });
        assert.equal(anonAvail.status, 404);

        const anonSvcs = await client({
          method: 'GET',
          url: `/api/v1/providers/${unverifiedProv.id}/services`,
        });
        assert.equal(anonSvcs.status, 404);

        // Unrelated customer -> 404
        const custAvail = await client({
          method: 'GET',
          url: `/api/v1/providers/${unverifiedProv.id}/availability?date=${futureIstDate}`,
          headers: { Authorization: `Bearer ${customerToken}` },
        });
        assert.equal(custAvail.status, 404);

        // Owning provider -> 200 (preserves Provider Hub Live Slot Simulator access)
        const ownerAvail = await client({
          method: 'GET',
          url: `/api/v1/providers/${unverifiedProv.id}/availability?date=${futureIstDate}`,
          headers: { Authorization: `Bearer ${ownerToken}` },
        });
        assert.equal(ownerAvail.status, 200);

        const ownerSvcs = await client({
          method: 'GET',
          url: `/api/v1/providers/${unverifiedProv.id}/services`,
          headers: { Authorization: `Bearer ${ownerToken}` },
        });
        assert.equal(ownerSvcs.status, 200);

        // Admin -> 200
        const adminAvail = await client({
          method: 'GET',
          url: `/api/v1/providers/${unverifiedProv.id}/availability?date=${futureIstDate}`,
          headers: { Authorization: `Bearer ${adminToken}` },
        });
        assert.equal(adminAvail.status, 200);
      } finally {
        prisma.provider.findUnique = prevFindUnique;
      }
    });
  });
});
