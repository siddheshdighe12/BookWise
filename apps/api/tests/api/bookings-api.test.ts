process.env.NODE_ENV = 'test';
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import app from '../../src/index';
import { createTestClient } from '../helpers/test-client';
import { prisma } from '../../src/config/prisma';
import { customerAuthHeader, TEST_CUSTOMER, TEST_CUSTOMER_2, customer2AuthHeader } from '../helpers/auth-helper';

const client = createTestClient(app);

describe('Bookings API Routes (/api/v1/bookings)', () => {
  const originalBookingFindFirst = prisma.booking.findFirst;
  const originalBookingFindUnique = prisma.booking.findUnique;
  const originalBookingFindMany = prisma.booking.findMany;
  const originalBookingCreate = prisma.booking.create;
  const originalBookingUpdate = prisma.booking.update;
  const originalBookingUpdateMany = prisma.booking.updateMany;
  const originalProviderFindUnique = prisma.provider.findUnique;
  const originalServiceFindFirst = prisma.service.findFirst;
  const originalAvailabilityRuleFindMany = prisma.availabilityRule.findMany;
  const originalAvailabilityExceptionFindMany = prisma.availabilityException.findMany;
  const originalNotificationCreate = prisma.notification.create;
  const originalAuditLogCreate = prisma.auditLog.create;
  const originalAuditLogFindMany = prisma.auditLog.findMany;
  const originalTransaction = prisma.$transaction;
  const originalQueryRaw = prisma.$queryRaw;

  const mockProviderId = 'prov_test_bookings_001';
  const mockServiceId = 'srv_test_bookings_001';

  const getFutureIstSlot = (daysAhead = 1, startHour = '10:00', endHour = '11:00') => {
    const dt = new Date(Date.now() + daysAhead * 86400000);
    const istDate = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(dt);
    return {
      date: istDate,
      startTs: new Date(`${istDate}T${startHour}:00+05:30`).toISOString(),
      endTs: new Date(`${istDate}T${endHour}:00+05:30`).toISOString(),
    };
  };

  const weekdayRules = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'].map(
    (dayOfWeek, i) => ({
      id: `rule_${i}`,
      providerId: mockProviderId,
      dayOfWeek,
      startTime: '09:00',
      endTime: '18:00',
      slotDurationMinutes: 60,
      isActive: true,
    })
  );

  const mockBooking: any = {
    id: 'bkg_sample_12345',
    bookingNumber: 'BW-999999-123',
    customerId: TEST_CUSTOMER.userId,
    providerId: mockProviderId,
    serviceId: mockServiceId,
    status: 'confirmed',
    startTs: new Date(getFutureIstSlot(1, '10:00', '11:00').startTs),
    endTs: new Date(getFutureIstSlot(1, '10:00', '11:00').endTs),
    totalAmount: 500,
    customerAddress: 'Flat 301, Silver Sands, Bandra West, Mumbai',
    service: {
      id: mockServiceId,
      title: 'Fan Repair',
      durationMinutes: 60,
      price: 500,
    },
    provider: {
      id: mockProviderId,
      userId: 'usr_prov_random_1',
      businessName: 'Electric Master',
      address: 'Bandra, Mumbai',
      city: 'Mumbai',
      ratingAverage: 4.8,
      user: {
        id: 'usr_prov_random_1',
        email: 'provider@master.in',
        name: 'Electric Master',
      },
    },
    customer: {
      id: TEST_CUSTOMER.userId,
      name: 'Customer One',
      phone: '+919876543210',
      email: TEST_CUSTOMER.email,
    },
    payment: null,
    review: null,
  };

  before(() => {
    prisma.provider.findUnique = (async () => ({ id: mockProviderId, isVerified: true })) as any;
    prisma.service.findFirst = (async () => ({
      id: mockServiceId,
      providerId: mockProviderId,
      title: 'Fan Repair',
      durationMinutes: 60,
      price: 500,
      isActive: true,
    })) as any;
    prisma.availabilityRule.findMany = (async () => weekdayRules) as any;
    prisma.availabilityException.findMany = (async () => []) as any;

    prisma.booking.findUnique = (async (args: any) => {
      if (args.where?.id === mockBooking.id) {
        return mockBooking;
      }
      return null;
    }) as any;

    prisma.booking.findMany = (async () => [mockBooking]) as any;

    prisma.booking.create = (async (args: any) => ({
      ...mockBooking,
      ...args.data,
      id: 'bkg_new_created_999',
    })) as any;

    prisma.booking.update = (async (args: any) => ({
      ...mockBooking,
      ...args.data,
    })) as any;

    prisma.booking.updateMany = (async () => ({ count: 1 })) as any;
    prisma.notification.create = (async (args: any) => ({
      id: 'notif_test_1',
      ...args.data,
      isRead: false,
      createdAt: new Date(),
    })) as any;
    prisma.auditLog.create = (async (args: any) => ({
      id: 'audit_test_1',
      ...args.data,
      createdAt: new Date(),
    })) as any;
    prisma.auditLog.findMany = (async () => []) as any;
    prisma.$queryRaw = (async () => [{ pg_advisory_xact_lock: '' }]) as any;
    prisma.$transaction = (async (fn: any) => fn(prisma)) as any;
  });

  after(() => {
    prisma.booking.findFirst = originalBookingFindFirst;
    prisma.booking.findUnique = originalBookingFindUnique;
    prisma.booking.findMany = originalBookingFindMany;
    prisma.booking.create = originalBookingCreate;
    prisma.booking.update = originalBookingUpdate;
    prisma.booking.updateMany = originalBookingUpdateMany;
    prisma.provider.findUnique = originalProviderFindUnique;
    prisma.service.findFirst = originalServiceFindFirst;
    prisma.availabilityRule.findMany = originalAvailabilityRuleFindMany;
    prisma.availabilityException.findMany = originalAvailabilityExceptionFindMany;
    prisma.notification.create = originalNotificationCreate;
    prisma.auditLog.create = originalAuditLogCreate;
    prisma.auditLog.findMany = originalAuditLogFindMany;
    prisma.$transaction = originalTransaction;
    prisma.$queryRaw = originalQueryRaw;
  });

  describe('POST /api/v1/bookings/hold', () => {
    it('should reject when end time is before start time (400 INVALID_TIME_RANGE)', async () => {
      const now = Date.now();
      const res = await client({
        method: 'POST',
        url: '/api/v1/bookings/hold',
        headers: customerAuthHeader(),
        body: {
          providerId: mockProviderId,
          serviceId: mockServiceId,
          startTs: new Date(now + 90000000).toISOString(),
          endTs: new Date(now + 86400000).toISOString(), // earlier than start
        },
      });

      assert.equal(res.status, 400);
      assert.equal(res.body.success, false);
      assert.equal(res.body.error?.code, 'INVALID_TIME_RANGE');
    });

    it('should reject when slot is in the past (400 PAST_TIME)', async () => {
      const pastTime = new Date(Date.now() - 3600000).toISOString();
      const pastEnd = new Date(Date.now() - 1800000).toISOString();

      const res = await client({
        method: 'POST',
        url: '/api/v1/bookings/hold',
        headers: customerAuthHeader(),
        body: {
          providerId: mockProviderId,
          serviceId: mockServiceId,
          startTs: pastTime,
          endTs: pastEnd,
        },
      });

      assert.equal(res.status, 400);
      assert.equal(res.body.success, false);
      assert.equal(res.body.error?.code, 'PAST_TIME');
    });

    it('should reject when slot conflicts with another booking (409 SLOT_CONFLICT)', async () => {
      // Mock conflicting booking found
      prisma.booking.findFirst = (async () => ({ id: 'conflicting_bkg_123' })) as any;

      const slot = getFutureIstSlot(1, '10:00', '11:00');

      const res = await client({
        method: 'POST',
        url: '/api/v1/bookings/hold',
        headers: customerAuthHeader(),
        body: {
          providerId: mockProviderId,
          serviceId: mockServiceId,
          startTs: slot.startTs,
          endTs: slot.endTs,
        },
      });

      assert.equal(res.status, 409);
      assert.equal(res.body.success, false);
      assert.equal(res.body.error?.code, 'SLOT_CONFLICT');
    });

    it('should successfully hold slot and return 10-minute hold expiration', async () => {
      // Mock no conflict
      prisma.booking.findFirst = (async () => null) as any;

      const slot = getFutureIstSlot(1, '10:00', '11:00');

      const res = await client({
        method: 'POST',
        url: '/api/v1/bookings/hold',
        headers: customerAuthHeader(),
        body: {
          providerId: mockProviderId,
          serviceId: mockServiceId,
          startTs: slot.startTs,
          endTs: slot.endTs,
        },
      });

      assert.ok(res.status === 200 || res.status === 201);
      assert.equal(res.body.success, true);
      assert.ok(res.body.data?.holdId);
      assert.equal(res.body.data?.expiresSeconds, 600);
    });
  });

  describe('POST /api/v1/bookings', () => {
    it('should reject booking creation when customerAddress is missing (422 VALIDATION_ERROR)', async () => {
      const slot = getFutureIstSlot(1, '10:00', '11:00');

      const res = await client({
        method: 'POST',
        url: '/api/v1/bookings',
        headers: customerAuthHeader(),
        body: {
          providerId: mockProviderId,
          serviceId: mockServiceId,
          startTs: slot.startTs,
          endTs: slot.endTs,
          // customerAddress missing
        },
      });

      assert.equal(res.status, 422);
      assert.equal(res.body.success, false);
      assert.equal(res.body.error?.code, 'VALIDATION_ERROR');
    });

    it('should create confirmed booking when valid payload is provided', async () => {
      prisma.booking.findFirst = (async () => null) as any;

      const slot = getFutureIstSlot(1, '10:00', '11:00');

      const res = await client({
        method: 'POST',
        url: '/api/v1/bookings',
        headers: customerAuthHeader(),
        body: {
          providerId: mockProviderId,
          serviceId: mockServiceId,
          startTs: slot.startTs,
          endTs: slot.endTs,
          customerAddress: 'Flat 401, Sea View, Prabhadevi, Mumbai',
        },
      });

      assert.ok(res.status === 200 || res.status === 201);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data?.status, 'confirmed');
    });
  });

  describe('GET /api/v1/bookings/my & /:id', () => {
    it('should return list of user bookings on GET /my', async () => {
      const res = await client({
        method: 'GET',
        url: '/api/v1/bookings/my',
        headers: customerAuthHeader(),
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.ok(Array.isArray(res.body.data));
    });

    it('should return booking details for authorized customer', async () => {
      const res = await client({
        method: 'GET',
        url: `/api/v1/bookings/${mockBooking.id}`,
        headers: customerAuthHeader(),
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data?.id, mockBooking.id);
    });

    it('should associate newly created booking with authenticated customer, isolate Customer A from Customer B, and return empty array when customer has no bookings', async () => {
      const inMemoryStore: any[] = [];
      const prevCreate = prisma.booking.create;
      const prevFindMany = prisma.booking.findMany;
      const prevFindFirst = prisma.booking.findFirst;

      prisma.booking.findFirst = (async () => null) as any;
      prisma.booking.create = (async (args: any) => {
        const created = {
          ...mockBooking,
          ...args.data,
          id: `bkg_mem_${inMemoryStore.length + 1}`,
        };
        inMemoryStore.push(created);
        return created;
      }) as any;

      prisma.booking.findMany = (async (args: any) => {
        const targetCustomerId = args?.where?.customerId;
        return inMemoryStore.filter(
          (b) => b.customerId === targetCustomerId && b.status !== 'expired'
        );
      }) as any;

      try {
        // 1. Empty state for Customer A before booking
        const emptyRes = await client({
          method: 'GET',
          url: '/api/v1/bookings/my',
          headers: customerAuthHeader(),
        });
        assert.equal(emptyRes.status, 200);
        assert.equal(emptyRes.body.success, true);
        assert.deepEqual(emptyRes.body.data, []);

        // 2. Customer A creates a booking
        const slot = getFutureIstSlot(1, '10:00', '11:00');
        const createRes = await client({
          method: 'POST',
          url: '/api/v1/bookings',
          headers: customerAuthHeader(),
          body: {
            providerId: mockProviderId,
            serviceId: mockServiceId,
            startTs: slot.startTs,
            endTs: slot.endTs,
            customerAddress: 'Flat 502, Pali Hill, Bandra West, Mumbai',
          },
        });
        assert.equal(createRes.status, 201);
        assert.equal(createRes.body.data?.customerId, TEST_CUSTOMER.userId);

        // 3. Customer A sees their newly created booking in GET /my
        const custARes = await client({
          method: 'GET',
          url: '/api/v1/bookings/my',
          headers: customerAuthHeader(),
        });
        assert.equal(custARes.status, 200);
        assert.equal(custARes.body.data.length, 1);
        assert.equal(custARes.body.data[0].id, createRes.body.data.id);
        assert.equal(custARes.body.data[0].customerId, TEST_CUSTOMER.userId);

        // 4. Customer B cannot see Customer A's booking
        const custBRes = await client({
          method: 'GET',
          url: '/api/v1/bookings/my',
          headers: customer2AuthHeader(),
        });
        assert.equal(custBRes.status, 200);
        assert.deepEqual(custBRes.body.data, []);
      } finally {
        prisma.booking.create = prevCreate;
        prisma.booking.findMany = prevFindMany;
        prisma.booking.findFirst = prevFindFirst;
      }
    });
  });

  describe('POST /api/v1/bookings/:id/cancel', () => {
    it('should reject cancellation if reason is too short (< 5 chars)', async () => {
      const res = await client({
        method: 'POST',
        url: `/api/v1/bookings/${mockBooking.id}/cancel`,
        headers: customerAuthHeader(),
        body: {
          reason: 'no',
        },
      });

      assert.equal(res.status, 422);
      assert.equal(res.body.success, false);
      assert.equal(res.body.error?.code, 'VALIDATION_ERROR');
    });

    it('should cancel booking when valid reason is provided', async () => {
      const res = await client({
        method: 'POST',
        url: `/api/v1/bookings/${mockBooking.id}/cancel`,
        headers: customerAuthHeader(),
        body: {
          reason: 'Need to travel out of city urgently',
        },
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data?.status, 'cancelled');
    });
  });

  describe('Booking & Slot-Hold Validation Hardening', () => {
    it('1. rejects unverified providers on /hold and direct booking with 403 PROVIDER_NOT_VERIFIED', async () => {
      const prevProvider = prisma.provider.findUnique;
      prisma.provider.findUnique = (async () => ({ id: mockProviderId, isVerified: false })) as any;
      const slot = getFutureIstSlot(1, '10:00', '11:00');

      try {
        const holdRes = await client({
          method: 'POST',
          url: '/api/v1/bookings/hold',
          headers: customerAuthHeader(),
          body: { providerId: mockProviderId, serviceId: mockServiceId, startTs: slot.startTs, endTs: slot.endTs },
        });
        assert.equal(holdRes.status, 403);
        assert.equal(holdRes.body.error?.code, 'PROVIDER_NOT_VERIFIED');

        const directRes = await client({
          method: 'POST',
          url: '/api/v1/bookings',
          headers: customerAuthHeader(),
          body: {
            providerId: mockProviderId,
            serviceId: mockServiceId,
            startTs: slot.startTs,
            endTs: slot.endTs,
            customerAddress: 'Bandra West, Mumbai',
          },
        });
        assert.equal(directRes.status, 403);
        assert.equal(directRes.body.error?.code, 'PROVIDER_NOT_VERIFIED');
      } finally {
        prisma.provider.findUnique = prevProvider;
      }
    });

    it('2. rejects slots outside provider working hours (409 SLOT_UNAVAILABLE)', async () => {
      const slot = getFutureIstSlot(1, '20:00', '21:00');
      const res = await client({
        method: 'POST',
        url: '/api/v1/bookings',
        headers: customerAuthHeader(),
        body: {
          providerId: mockProviderId,
          serviceId: mockServiceId,
          startTs: slot.startTs,
          endTs: slot.endTs,
          customerAddress: 'Andheri West, Mumbai',
        },
      });
      assert.equal(res.status, 409);
      assert.equal(res.body.error?.code, 'SLOT_UNAVAILABLE');
    });

    it('3. rejects slots falling on a blocked availability exception (409 SLOT_UNAVAILABLE)', async () => {
      const slot = getFutureIstSlot(1, '10:00', '11:00');
      const prevExc = prisma.availabilityException.findMany;
      prisma.availabilityException.findMany = (async () => [
        { date: slot.date, isAvailable: false, reason: 'Public Holiday Closed' },
      ]) as any;

      try {
        const res = await client({
          method: 'POST',
          url: '/api/v1/bookings/hold',
          headers: customerAuthHeader(),
          body: { providerId: mockProviderId, serviceId: mockServiceId, startTs: slot.startTs, endTs: slot.endTs },
        });
        assert.equal(res.status, 409);
        assert.equal(res.body.error?.code, 'SLOT_UNAVAILABLE');
      } finally {
        prisma.availabilityException.findMany = prevExc;
      }
    });

    it('4. rejects bookings whose duration does not match service.durationMinutes (400 INVALID_DURATION)', async () => {
      const slot = getFutureIstSlot(1, '10:00', '12:00'); // 120 mins for 60-min service
      const res = await client({
        method: 'POST',
        url: '/api/v1/bookings/hold',
        headers: customerAuthHeader(),
        body: { providerId: mockProviderId, serviceId: mockServiceId, startTs: slot.startTs, endTs: slot.endTs },
      });
      assert.equal(res.status, 400);
      assert.equal(res.body.error?.code, 'INVALID_DURATION');
    });

    it('5. rejects cross-day IST bookings (400 CROSS_DAY_SLOT)', async () => {
      const day1 = getFutureIstSlot(1, '23:30', '23:59').date;
      const day2 = getFutureIstSlot(2, '00:30', '01:00').date;
      const res = await client({
        method: 'POST',
        url: '/api/v1/bookings',
        headers: customerAuthHeader(),
        body: {
          providerId: mockProviderId,
          serviceId: mockServiceId,
          startTs: new Date(`${day1}T23:30:00+05:30`).toISOString(),
          endTs: new Date(`${day2}T00:30:00+05:30`).toISOString(),
          customerAddress: 'Dadar West, Mumbai',
        },
      });
      assert.equal(res.status, 400);
      assert.equal(res.body.error?.code, 'CROSS_DAY_SLOT');
    });

    it('6. rejects confirmation when hold payload mismatches reserved slotHoldId (400 HOLD_MISMATCH)', async () => {
      const slot = getFutureIstSlot(1, '10:00', '11:00');
      const otherSlot = getFutureIstSlot(1, '12:00', '13:00');
      const prevFindUnique = prisma.booking.findUnique;
      prisma.booking.findUnique = (async () => ({
        id: 'hold_match_1',
        customerId: TEST_CUSTOMER.userId,
        providerId: mockProviderId,
        serviceId: mockServiceId,
        status: 'pending',
        startTs: new Date(slot.startTs),
        endTs: new Date(slot.endTs),
        heldUntil: new Date(Date.now() + 300_000),
      })) as any;

      try {
        const res = await client({
          method: 'POST',
          url: '/api/v1/bookings',
          headers: customerAuthHeader(),
          body: {
            providerId: mockProviderId,
            serviceId: mockServiceId,
            startTs: otherSlot.startTs,
            endTs: otherSlot.endTs,
            slotHoldId: 'hold_match_1',
            customerAddress: 'Andheri East, Mumbai',
          },
        });
        assert.equal(res.status, 400);
        assert.equal(res.body.error?.code, 'HOLD_MISMATCH');
      } finally {
        prisma.booking.findUnique = prevFindUnique;
      }
    });
  });
});
