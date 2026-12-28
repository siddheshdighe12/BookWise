process.env.NODE_ENV = 'test';
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import app from '../../src/index';
import { createTestClient } from '../helpers/test-client';
import { prisma } from '../../src/config/prisma';
import {
  TEST_CUSTOMER,
  TEST_CUSTOMER_2,
  TEST_PROVIDER,
  TEST_ADMIN,
  generateTestAccessToken,
  customerAuthHeader,
  customer2AuthHeader,
  providerAuthHeader,
  adminAuthHeader,
} from '../helpers/auth-helper';

const client = createTestClient(app);

function nextFutureIstMonday(weeksAhead = 1): string {
  const istNowStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  const [y, m, d] = istNowStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const day = dt.getUTCDay();
  const daysUntilMon = ((1 - day + 7) % 7 || 7) + (weeksAhead - 1) * 7;
  dt.setUTCDate(dt.getUTCDate() + daysUntilMon);
  return dt.toISOString().split('T')[0];
}

function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().split('T')[0];
}

describe('Provider Reschedule & Availability Flow Regression Suite', () => {
  const originalTransaction = prisma.$transaction;
  const originalQueryRaw = prisma.$queryRaw;
  const originalProviderFindUnique = prisma.provider.findUnique;
  const originalServiceFindFirst = prisma.service.findFirst;
  const originalAvailabilityRuleFindMany = prisma.availabilityRule.findMany;
  const originalAvailabilityExceptionFindMany = prisma.availabilityException.findMany;
  const originalBookingFindMany = prisma.booking.findMany;
  const originalBookingFindFirst = prisma.booking.findFirst;
  const originalBookingFindUnique = prisma.booking.findUnique;
  const originalBookingUpdate = prisma.booking.update;
  const originalBookingUpdateMany = prisma.booking.updateMany;
  const originalNotificationCreate = prisma.notification.create;

  const providerId = '11111111-1111-4111-8111-111111111111';
  const serviceId = '22222222-2222-4222-8222-222222222222';
  const bookingId = '33333333-3333-4333-8333-333333333333';
  const otherBookingId = '44444444-4444-4444-8444-444444444444';
  const cancelledBookingId = '55555555-5555-4555-8555-555555555555';
  const expiredHoldId = '66666666-6666-4666-8666-666666666666';

  const mondayDate = nextFutureIstMonday(1);
  const tuesdayDate = addDays(mondayDate, 1);
  const sundayDate = addDays(mondayDate, 6);
  const blockedWednesdayDate = addDays(mondayDate, 2);

  const rules = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'].map((day, idx) => ({
    id: `rule_${idx}`,
    providerId,
    dayOfWeek: day,
    startTime: '09:00',
    endTime: '18:00',
    slotDurationMinutes: 60,
    isActive: true,
  }));

  const exceptions = [
    {
      id: 'exc_wed_off',
      providerId,
      date: blockedWednesdayDate,
      isAvailable: false,
      startTime: null,
      endTime: null,
      reason: 'Festival closed',
    },
  ];

  let providerRecord: any;
  let serviceRecord: any;

  const baseProviderRecord = {
    id: providerId,
    userId: TEST_PROVIDER.userId,
    businessName: 'Shree Ganesh Electrical Works',
    address: 'Andheri West, Mumbai',
    city: 'Mumbai',
    ratingAverage: 4.9,
    isVerified: true,
    user: { id: TEST_PROVIDER.userId, name: 'Ganesh', email: TEST_PROVIDER.email },
    availabilityRules: rules,
    availabilityExceptions: [] as any[],
  };

  const baseServiceRecord = {
    id: serviceId,
    providerId,
    title: 'house wiring',
    durationMinutes: 60,
    price: 999,
    isActive: true,
  };

  let bookingsStore: any[];
  let notificationsLog: any[];

  function matchesRangeAndStatus(b: any, where: any) {
    if (where?.providerId && b.providerId !== where.providerId) return false;
    if (where?.id?.not && b.id === where.id.not) return false;
    if (where?.status?.in && !where.status.in.includes(b.status)) return false;
    if (where?.status?.not && b.status === where.status.not) return false;
    if (where?.customerId && b.customerId !== where.customerId) return false;
    if (where?.provider?.userId && TEST_PROVIDER.userId !== where.provider.userId) return false;
    if (where?.startTs?.lte && new Date(b.startTs).getTime() > new Date(where.startTs.lte).getTime()) return false;
    if (where?.endTs?.gte && new Date(b.endTs).getTime() < new Date(where.endTs.gte).getTime()) return false;
    return true;
  }

  function hydrateBooking(b: any) {
    return {
      ...b,
      provider: providerRecord,
      service: serviceRecord,
      customer: {
        id: b.customerId,
        name: b.customerId === TEST_CUSTOMER.userId ? 'Aditya Customer' : 'Customer Two',
        email: TEST_CUSTOMER.email,
        phone: '+919876543210',
      },
      payment: null,
      review: null,
    };
  }

  beforeEach(() => {
    providerRecord = { ...baseProviderRecord };
    serviceRecord = { ...baseServiceRecord };
    notificationsLog = [];
    bookingsStore = [
      {
        id: bookingId,
        bookingNumber: 'BW-768466-678',
        customerId: TEST_CUSTOMER.userId,
        providerId,
        serviceId,
        status: 'confirmed',
        startTs: new Date(`${mondayDate}T09:00:00+05:30`),
        endTs: new Date(`${mondayDate}T10:00:00+05:30`),
        totalAmount: 999,
        customerAddress: 'Andheri West, Mumbai',
        notes: null,
        heldUntil: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: otherBookingId,
        bookingNumber: 'BW-999111-222',
        customerId: TEST_CUSTOMER_2.userId,
        providerId,
        serviceId,
        status: 'confirmed',
        startTs: new Date(`${tuesdayDate}T11:00:00+05:30`),
        endTs: new Date(`${tuesdayDate}T12:00:00+05:30`),
        totalAmount: 999,
        customerAddress: 'Powai, Mumbai',
        notes: null,
        heldUntil: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: cancelledBookingId,
        bookingNumber: 'BW-333444-555',
        customerId: TEST_CUSTOMER_2.userId,
        providerId,
        serviceId,
        status: 'cancelled',
        startTs: new Date(`${tuesdayDate}T14:00:00+05:30`),
        endTs: new Date(`${tuesdayDate}T15:00:00+05:30`),
        totalAmount: 999,
        customerAddress: 'Bandra, Mumbai',
        notes: null,
        heldUntil: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: expiredHoldId,
        bookingNumber: 'BW-666777-888',
        customerId: TEST_CUSTOMER_2.userId,
        providerId,
        serviceId,
        status: 'pending',
        startTs: new Date(`${tuesdayDate}T15:00:00+05:30`),
        endTs: new Date(`${tuesdayDate}T16:00:00+05:30`),
        totalAmount: 999,
        customerAddress: 'Juhu, Mumbai',
        notes: null,
        heldUntil: new Date(Date.now() - 60_000),
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    prisma.$queryRaw = (async () => [{ pg_advisory_xact_lock: '' }]) as any;

    prisma.provider.findUnique = (async (args: any) => {
      if (args?.where?.id !== providerId) return null;
      const excDate = args?.include?.availabilityExceptions?.where?.date;
      return {
        ...providerRecord,
        availabilityRules: rules,
        availabilityExceptions: excDate ? exceptions.filter((e) => e.date === excDate) : exceptions,
      };
    }) as any;

    prisma.service.findFirst = (async (args: any) => {
      if (args?.where?.id === serviceId && args?.where?.providerId === providerId) return serviceRecord;
      return null;
    }) as any;

    prisma.availabilityRule.findMany = (async (args: any) => {
      if (args?.where?.providerId === providerId) return rules.filter((r) => r.isActive);
      return [];
    }) as any;

    prisma.availabilityException.findMany = (async (args: any) => {
      const dt = args?.where?.date;
      return exceptions.filter((e) => e.providerId === args?.where?.providerId && (!dt || e.date === dt));
    }) as any;

    prisma.booking.findMany = (async (args: any) => {
      return bookingsStore.filter((b) => matchesRangeAndStatus(b, args?.where)).map(hydrateBooking);
    }) as any;

    prisma.booking.findUnique = (async (args: any) => {
      const found = bookingsStore.find((b) => b.id === args?.where?.id);
      return found ? hydrateBooking(found) : null;
    }) as any;

    prisma.booking.findFirst = (async (args: any) => {
      const where = args?.where || {};
      const match = bookingsStore.find((b) => {
        if (where.providerId && b.providerId !== where.providerId) return false;
        if (where.id?.not && b.id === where.id.not) return false;
        if (where.startTs?.lt && !(new Date(b.startTs).getTime() < new Date(where.startTs.lt).getTime())) return false;
        if (where.endTs?.gt && !(new Date(b.endTs).getTime() > new Date(where.endTs.gt).getTime())) return false;
        if (Array.isArray(where.OR)) {
          return where.OR.some((clause: any) => {
            if (clause.status?.in) return clause.status.in.includes(b.status);
            if (clause.status === 'pending' && clause.heldUntil?.gt) {
              return b.status === 'pending' && b.heldUntil && new Date(b.heldUntil).getTime() > new Date(clause.heldUntil.gt).getTime();
            }
            return false;
          });
        }
        return true;
      });
      return match ? hydrateBooking(match) : null;
    }) as any;

    prisma.booking.update = (async (args: any) => {
      const idx = bookingsStore.findIndex((b) => b.id === args?.where?.id);
      if (idx === -1) throw new Error('Booking not found');
      bookingsStore[idx] = { ...bookingsStore[idx], ...args.data, updatedAt: new Date() };
      return hydrateBooking(bookingsStore[idx]);
    }) as any;

    prisma.booking.updateMany = (async () => ({ count: 0 })) as any;

    prisma.notification.create = (async (args: any) => {
      notificationsLog.push(args.data);
      return { id: `notif_${notificationsLog.length}`, ...args.data };
    }) as any;

    prisma.$transaction = (async (fn: any) => fn(prisma)) as any;
  });

  afterEach(() => {
    prisma.$transaction = originalTransaction;
    prisma.$queryRaw = originalQueryRaw;
    prisma.provider.findUnique = originalProviderFindUnique;
    prisma.service.findFirst = originalServiceFindFirst;
    prisma.availabilityRule.findMany = originalAvailabilityRuleFindMany;
    prisma.availabilityException.findMany = originalAvailabilityExceptionFindMany;
    prisma.booking.findMany = originalBookingFindMany;
    prisma.booking.findFirst = originalBookingFindFirst;
    prisma.booking.findUnique = originalBookingFindUnique;
    prisma.booking.update = originalBookingUpdate;
    prisma.booking.updateMany = originalBookingUpdateMany;
    prisma.notification.create = originalNotificationCreate;
  });

  it('loads genuine provider IST slots for another weekday, respects duration & blocks only active conflicts', async () => {
    const res = await client({
      method: 'GET',
      url: `/api/v1/providers/${providerId}/availability?date=${tuesdayDate}&serviceId=${serviceId}&durationMinutes=60`,
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.data.isOpen, true);
    const slots = res.body.data.slots;
    assert.equal(slots.length, 9, '09:00-18:00 with 60m duration yields 9 slots');

    const slot10 = slots.find((s: any) => s.startTime === '10:00');
    const slot11 = slots.find((s: any) => s.startTime === '11:00');
    const slot14 = slots.find((s: any) => s.startTime === '14:00');
    const slot15 = slots.find((s: any) => s.startTime === '15:00');

    assert.equal(slot10.isAvailable, true, '10:00 IST must be available');
    assert.equal(slot10.startIso, `${tuesdayDate}T10:00:00+05:30`);
    assert.equal(slot11.isAvailable, false, '11:00 IST booked slot must be blocked');
    assert.equal(slot14.isAvailable, true, 'cancelled booking at 14:00 IST must not block availability');
    assert.equal(slot15.isAvailable, true, 'expired hold at 15:00 IST must not block availability');
  });

  it('returns closed/empty availability for non-working Sunday and blocked exception dates', async () => {
    const sundayRes = await client({
      method: 'GET',
      url: `/api/v1/providers/${providerId}/availability?date=${sundayDate}&serviceId=${serviceId}`,
    });
    assert.equal(sundayRes.status, 200);
    assert.equal(sundayRes.body.data.isOpen, false);
    assert.deepEqual(sundayRes.body.data.slots, []);

    const blockedRes = await client({
      method: 'GET',
      url: `/api/v1/providers/${providerId}/availability?date=${blockedWednesdayDate}&serviceId=${serviceId}`,
    });
    assert.equal(blockedRes.status, 200);
    assert.equal(blockedRes.body.data.isOpen, false);
    assert.equal(blockedRes.body.data.reason, 'Festival closed');
  });

  it('excludes own booking slot on same-day availability preview when excludeBookingId is provided', async () => {
    const res = await client({
      method: 'GET',
      url: `/api/v1/providers/${providerId}/availability?date=${mondayDate}&serviceId=${serviceId}&excludeBookingId=${bookingId}`,
    });
    assert.equal(res.status, 200);
    const slot09 = res.body.data.slots.find((s: any) => s.startTime === '09:00');
    assert.equal(slot09.isAvailable, true);
  });

  it('allows the booking provider to reschedule into open working hours, preserves booking ID/number, notifies customer, and customer sees update', async () => {
    const newStartIso = new Date(`${tuesdayDate}T14:00:00+05:30`).toISOString();
    const newEndIso = new Date(`${tuesdayDate}T15:00:00+05:30`).toISOString();

    const res = await client({
      method: 'POST',
      url: `/api/v1/bookings/${bookingId}/reschedule`,
      headers: providerAuthHeader(),
      body: {
        newStartTs: newStartIso,
        newEndTs: newEndIso,
        reason: 'Provider adjusted schedule',
      },
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.id, bookingId);
    assert.equal(res.body.data.bookingNumber, 'BW-768466-678');
    assert.equal(new Date(res.body.data.startTs).toISOString(), newStartIso);
    assert.equal(new Date(res.body.data.endTs).toISOString(), newEndIso);
    assert.ok(res.body.data.notes.includes('[Rescheduled by Provider]: Provider adjusted schedule'));

    await new Promise((r) => setTimeout(r, 10));
    const custNotif = notificationsLog.find((n) => n.userId === TEST_CUSTOMER.userId);
    const provNotif = notificationsLog.find((n) => n.userId === TEST_PROVIDER.userId);
    assert.ok(custNotif?.title.includes('Provider'), 'Customer notification attributes provider reschedule');
    assert.equal(provNotif, undefined, 'Provider does not receive "Rescheduled by Customer" for own action');

    // Customer GET /my sees the updated appointment times
    const custView = await client({
      method: 'GET',
      url: '/api/v1/bookings/my',
      headers: customerAuthHeader(),
    });
    assert.equal(custView.status, 200);
    const updatedBooking = custView.body.data.find((b: any) => b.id === bookingId);
    assert.equal(new Date(updatedBooking.startTs).toISOString(), newStartIso);
  });

  it('rejects provider reschedule into overlapping booking (409 SLOT_CONFLICT) and outside working hours (409 SLOT_UNAVAILABLE)', async () => {
    const conflictRes = await client({
      method: 'POST',
      url: `/api/v1/bookings/${bookingId}/reschedule`,
      headers: providerAuthHeader(),
      body: {
        newStartTs: new Date(`${tuesdayDate}T11:00:00+05:30`).toISOString(),
        newEndTs: new Date(`${tuesdayDate}T12:00:00+05:30`).toISOString(),
      },
    });
    assert.equal(conflictRes.status, 409);
    assert.equal(conflictRes.body.error?.code, 'SLOT_CONFLICT');

    const offHoursRes = await client({
      method: 'POST',
      url: `/api/v1/bookings/${bookingId}/reschedule`,
      headers: providerAuthHeader(),
      body: {
        newStartTs: new Date(`${sundayDate}T10:00:00+05:30`).toISOString(),
        newEndTs: new Date(`${sundayDate}T11:00:00+05:30`).toISOString(),
      },
    });
    assert.equal(offHoursRes.status, 409);
    assert.equal(offHoursRes.body.error?.code, 'SLOT_UNAVAILABLE');
  });

  it('blocks unauthorized other providers and other customers (403 FORBIDDEN), while allowing admin and booking customer', async () => {
    const newStartTs = new Date(`${tuesdayDate}T16:00:00+05:30`).toISOString();
    const newEndTs = new Date(`${tuesdayDate}T17:00:00+05:30`).toISOString();

    const otherProviderToken = generateTestAccessToken({
      userId: 'usr_other_provider_999',
      email: 'other.prov@bookwise.in',
      role: 'PROVIDER',
    });

    const otherProvRes = await client({
      method: 'POST',
      url: `/api/v1/bookings/${bookingId}/reschedule`,
      headers: { Authorization: `Bearer ${otherProviderToken}` },
      body: { newStartTs, newEndTs },
    });
    assert.equal(otherProvRes.status, 403);

    const otherCustRes = await client({
      method: 'POST',
      url: `/api/v1/bookings/${bookingId}/reschedule`,
      headers: customer2AuthHeader(),
      body: { newStartTs, newEndTs },
    });
    assert.equal(otherCustRes.status, 403);

    const adminRes = await client({
      method: 'POST',
      url: `/api/v1/bookings/${bookingId}/reschedule`,
      headers: adminAuthHeader(),
      body: { newStartTs, newEndTs, reason: 'Admin intervention' },
    });
    assert.equal(adminRes.status, 200);
    assert.equal(TEST_ADMIN.role, 'ADMIN');
  });

  it('rejects invalid dates, zero/negative durations, past slots, and cross-IST-midnight slots', async () => {
    const malformedRes = await client({
      method: 'POST',
      url: `/api/v1/bookings/${bookingId}/reschedule`,
      headers: providerAuthHeader(),
      body: { newStartTs: 'not-a-date', newEndTs: '2026-12-29T10:00:00.000Z' },
    });
    assert.equal(malformedRes.status, 422);

    const slotStart = new Date(`${tuesdayDate}T12:00:00+05:30`).toISOString();
    const zeroDurRes = await client({
      method: 'POST',
      url: `/api/v1/bookings/${bookingId}/reschedule`,
      headers: providerAuthHeader(),
      body: { newStartTs: slotStart, newEndTs: slotStart },
    });
    assert.equal(zeroDurRes.status, 400);
    assert.equal(zeroDurRes.body.error?.code, 'INVALID_TIME_RANGE');

    const negDurRes = await client({
      method: 'POST',
      url: `/api/v1/bookings/${bookingId}/reschedule`,
      headers: providerAuthHeader(),
      body: {
        newStartTs: new Date(`${tuesdayDate}T13:00:00+05:30`).toISOString(),
        newEndTs: slotStart,
      },
    });
    assert.equal(negDurRes.status, 400);
    assert.equal(negDurRes.body.error?.code, 'INVALID_TIME_RANGE');

    const pastRes = await client({
      method: 'POST',
      url: `/api/v1/bookings/${bookingId}/reschedule`,
      headers: providerAuthHeader(),
      body: {
        newStartTs: new Date(Date.now() - 3600_000).toISOString(),
        newEndTs: new Date(Date.now() + 3600_000).toISOString(),
      },
    });
    assert.equal(pastRes.status, 400);
    assert.equal(pastRes.body.error?.code, 'PAST_TIME');

    const crossDayRes = await client({
      method: 'POST',
      url: `/api/v1/bookings/${bookingId}/reschedule`,
      headers: providerAuthHeader(),
      body: {
        newStartTs: new Date(`${tuesdayDate}T23:30:00+05:30`).toISOString(),
        newEndTs: new Date(`${addDays(tuesdayDate, 1)}T00:30:00+05:30`).toISOString(),
      },
    });
    assert.equal(crossDayRes.status, 400);
    assert.equal(crossDayRes.body.error?.code, 'CROSS_DAY_SLOT');
  });

  it('enforces exact working-hour boundaries, date exceptions, and fails safely when schedule data cannot be loaded', async () => {
    // Exact closing boundary 17:00-18:00 IST (within 09:00-18:00) -> succeeds
    const exactCloseRes = await client({
      method: 'POST',
      url: `/api/v1/bookings/${bookingId}/reschedule`,
      headers: providerAuthHeader(),
      body: {
        newStartTs: new Date(`${tuesdayDate}T17:00:00+05:30`).toISOString(),
        newEndTs: new Date(`${tuesdayDate}T18:00:00+05:30`).toISOString(),
      },
    });
    assert.equal(exactCloseRes.status, 200);

    // 1 minute past closing (17:01-18:01 IST) -> rejected
    const pastCloseRes = await client({
      method: 'POST',
      url: `/api/v1/bookings/${bookingId}/reschedule`,
      headers: providerAuthHeader(),
      body: {
        newStartTs: new Date(`${tuesdayDate}T17:01:00+05:30`).toISOString(),
        newEndTs: new Date(`${tuesdayDate}T18:01:00+05:30`).toISOString(),
      },
    });
    assert.equal(pastCloseRes.status, 409);
    assert.equal(pastCloseRes.body.error?.code, 'SLOT_UNAVAILABLE');

    // 1 minute before opening (08:59-09:59 IST) -> rejected
    const beforeOpenRes = await client({
      method: 'POST',
      url: `/api/v1/bookings/${bookingId}/reschedule`,
      headers: providerAuthHeader(),
      body: {
        newStartTs: new Date(`${tuesdayDate}T08:59:00+05:30`).toISOString(),
        newEndTs: new Date(`${tuesdayDate}T09:59:00+05:30`).toISOString(),
      },
    });
    assert.equal(beforeOpenRes.status, 409);
    assert.equal(beforeOpenRes.body.error?.code, 'SLOT_UNAVAILABLE');

    // Unavailable date exception -> rejected
    const exceptionRes = await client({
      method: 'POST',
      url: `/api/v1/bookings/${bookingId}/reschedule`,
      headers: providerAuthHeader(),
      body: {
        newStartTs: new Date(`${blockedWednesdayDate}T10:00:00+05:30`).toISOString(),
        newEndTs: new Date(`${blockedWednesdayDate}T11:00:00+05:30`).toISOString(),
      },
    });
    assert.equal(exceptionRes.status, 409);
    assert.equal(exceptionRes.body.error?.code, 'SLOT_UNAVAILABLE');

    // Schedule DB load failure -> fails safely (5xx), does NOT silently bypass schedule validation
    prisma.availabilityRule.findMany = (async () => {
      throw new Error('Availability query failure');
    }) as any;
    const beforeErrStart = bookingsStore.find((b) => b.id === bookingId).startTs;
    const errRes = await client({
      method: 'POST',
      url: `/api/v1/bookings/${bookingId}/reschedule`,
      headers: providerAuthHeader(),
      body: {
        newStartTs: new Date(`${tuesdayDate}T10:00:00+05:30`).toISOString(),
        newEndTs: new Date(`${tuesdayDate}T11:00:00+05:30`).toISOString(),
      },
    });
    assert.ok(errRes.status >= 500, `Expected 5xx error when schedule cannot load, got ${errRes.status}`);
    assert.equal(
      new Date(bookingsStore.find((b) => b.id === bookingId).startTs).getTime(),
      new Date(beforeErrStart).getTime(),
      'Booking timestamp must remain unchanged when schedule lookup fails'
    );
  });

  it('excludes the booking being rescheduled from conflict checks on partial same-day shift', async () => {
    const newStartTs = new Date(`${mondayDate}T09:30:00+05:30`).toISOString();
    const newEndTs = new Date(`${mondayDate}T10:30:00+05:30`).toISOString();

    const res = await client({
      method: 'POST',
      url: `/api/v1/bookings/${bookingId}/reschedule`,
      headers: providerAuthHeader(),
      body: {
        newStartTs,
        newEndTs,
        reason: 'Shifted 30 mins later on same day',
      },
    });
    assert.equal(res.status, 200);
    assert.equal(new Date(res.body.data.startTs).toISOString(), newStartTs);
  });

  it('rejects reschedule with wrong duration, unverified provider, inactive service, or same-customer active hold', async () => {
    // 1. Incorrect duration (120 mins instead of 60 mins) -> 400 INVALID_DURATION
    const wrongDurRes = await client({
      method: 'POST',
      url: `/api/v1/bookings/${bookingId}/reschedule`,
      headers: providerAuthHeader(),
      body: {
        newStartTs: new Date(`${tuesdayDate}T10:00:00+05:30`).toISOString(),
        newEndTs: new Date(`${tuesdayDate}T12:00:00+05:30`).toISOString(),
      },
    });
    assert.equal(wrongDurRes.status, 400);
    assert.equal(wrongDurRes.body.error?.code, 'INVALID_DURATION');

    // 2. Unverified provider -> 403 PROVIDER_NOT_VERIFIED
    providerRecord.isVerified = false;
    const unverifiedRes = await client({
      method: 'POST',
      url: `/api/v1/bookings/${bookingId}/reschedule`,
      headers: providerAuthHeader(),
      body: {
        newStartTs: new Date(`${tuesdayDate}T10:00:00+05:30`).toISOString(),
        newEndTs: new Date(`${tuesdayDate}T11:00:00+05:30`).toISOString(),
      },
    });
    assert.equal(unverifiedRes.status, 403);
    assert.equal(unverifiedRes.body.error?.code, 'PROVIDER_NOT_VERIFIED');
    providerRecord.isVerified = true;

    // 3. Inactive service -> 404 SERVICE_UNAVAILABLE
    serviceRecord.isActive = false;
    const inactiveSrvRes = await client({
      method: 'POST',
      url: `/api/v1/bookings/${bookingId}/reschedule`,
      headers: providerAuthHeader(),
      body: {
        newStartTs: new Date(`${tuesdayDate}T10:00:00+05:30`).toISOString(),
        newEndTs: new Date(`${tuesdayDate}T11:00:00+05:30`).toISOString(),
      },
    });
    assert.equal(inactiveSrvRes.status, 404);
    assert.equal(inactiveSrvRes.body.error?.code, 'SERVICE_UNAVAILABLE');
    serviceRecord.isActive = true;

    // 4. Same-customer active overlapping hold must also conflict (not silently bypass)
    bookingsStore.push({
      id: 'hold_same_cust_1',
      bookingNumber: 'BW-888111-000',
      customerId: TEST_CUSTOMER.userId,
      providerId,
      serviceId,
      status: 'pending',
      startTs: new Date(`${tuesdayDate}T16:00:00+05:30`),
      endTs: new Date(`${tuesdayDate}T17:00:00+05:30`),
      totalAmount: 999,
      customerAddress: 'Pending',
      notes: null,
      heldUntil: new Date(Date.now() + 300_000),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const sameCustHoldRes = await client({
      method: 'POST',
      url: `/api/v1/bookings/${bookingId}/reschedule`,
      headers: customerAuthHeader(),
      body: {
        newStartTs: new Date(`${tuesdayDate}T16:00:00+05:30`).toISOString(),
        newEndTs: new Date(`${tuesdayDate}T17:00:00+05:30`).toISOString(),
      },
    });
    assert.equal(sameCustHoldRes.status, 409);
    assert.equal(sameCustHoldRes.body.error?.code, 'SLOT_CONFLICT');
  });

  it('serializes concurrent reschedule requests targeting the same slot so only one succeeds', async () => {
    const targetStart = new Date(`${tuesdayDate}T13:00:00+05:30`).toISOString();
    const targetEnd = new Date(`${tuesdayDate}T14:00:00+05:30`).toISOString();

    let lockChain = Promise.resolve();
    const prevTx = prisma.$transaction;
    prisma.$transaction = (async (fn: any) => {
      const next = lockChain.then(() => fn(prisma));
      lockChain = next.then(
        () => undefined,
        () => undefined
      );
      return next;
    }) as any;

    try {
      const [r1, r2] = await Promise.all([
        client({
          method: 'POST',
          url: `/api/v1/bookings/${bookingId}/reschedule`,
          headers: providerAuthHeader(),
          body: { newStartTs: targetStart, newEndTs: targetEnd },
        }),
        client({
          method: 'POST',
          url: `/api/v1/bookings/${otherBookingId}/reschedule`,
          headers: providerAuthHeader(),
          body: { newStartTs: targetStart, newEndTs: targetEnd },
        }),
      ]);

      const statuses = [r1.status, r2.status].sort((a, b) => a - b);
      assert.deepEqual(statuses, [200, 409]);
      const failed = r1.status === 409 ? r1 : r2;
      assert.equal(failed.body.error?.code, 'SLOT_CONFLICT');
    } finally {
      prisma.$transaction = prevTx;
    }
  });
});
