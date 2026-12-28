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
  customerAuthHeader,
  customer2AuthHeader,
  providerAuthHeader,
} from '../helpers/auth-helper';

const client = createTestClient(app);

/**
 * Route-level concurrency & locking verification suite.
 * Serializes concurrent transactions per advisory lock key (mirroring PostgreSQL pg_advisory_xact_lock)
 * and enforces time-range overlap exclusion (mirroring PostgreSQL tsrange GiST 23P01) inside
 * an isolated in-memory transactional store.
 */
describe('Booking Routes Concurrency, Advisory Locking & Integrity Tests', () => {
  const originalTransaction = prisma.$transaction;
  const originalQueryRaw = prisma.$queryRaw;
  const originalProviderFindUnique = prisma.provider.findUnique;
  const originalServiceFindFirst = prisma.service.findFirst;
  const originalBookingFindFirst = prisma.booking.findFirst;
  const originalBookingFindUnique = prisma.booking.findUnique;
  const originalBookingCreate = prisma.booking.create;
  const originalBookingUpdate = prisma.booking.update;
  const originalBookingUpdateMany = prisma.booking.updateMany;
  const originalAvailabilityRuleFindMany = prisma.availabilityRule.findMany;
  const originalAvailabilityExceptionFindMany = prisma.availabilityException.findMany;
  const originalNotificationCreate = prisma.notification.create;
  const originalAuditLogCreate = prisma.auditLog.create;

  const providerId = 'prov_conc_001';
  const serviceId = 'srv_conc_001';
  const providerObj = {
    id: providerId,
    userId: TEST_PROVIDER.userId,
    businessName: 'Mumbai Spark Electricals',
    address: 'Andheri West, Mumbai',
    city: 'Mumbai',
    hourlyRate: 499,
    ratingAverage: 4.9,
    isVerified: true,
    user: { id: TEST_PROVIDER.userId, name: 'Ramesh', email: TEST_PROVIDER.email },
  };
  const serviceObj = {
    id: serviceId,
    providerId,
    title: 'MCB Inspection',
    price: 499,
    durationMinutes: 60,
    isActive: true,
  };
  const customers: Record<string, any> = {
    [TEST_CUSTOMER.userId]: {
      id: TEST_CUSTOMER.userId,
      name: 'Customer One',
      phone: '+919876543210',
      email: TEST_CUSTOMER.email,
    },
    [TEST_CUSTOMER_2.userId]: {
      id: TEST_CUSTOMER_2.userId,
      name: 'Customer Two',
      phone: '+919876543211',
      email: TEST_CUSTOMER_2.email,
    },
  };

  let bookings: any[] = [];
  let bookingSeq = 0;
  let lockQueues = new Map<string, Promise<unknown>>();
  let events: string[] = [];

  function matchesWhere(record: any, where: any): boolean {
    if (!where) return true;
    for (const [k, v] of Object.entries(where)) {
      if (v === undefined) continue;
      if (k === 'OR' && Array.isArray(v)) {
        if (!v.some((clause) => matchesWhere(record, clause))) return false;
        continue;
      }
      const val = record[k];
      if (v && typeof v === 'object' && !(v instanceof Date)) {
        const cond = v as Record<string, any>;
        if ('not' in cond && val === cond.not) return false;
        if ('in' in cond && !cond.in.includes(val)) return false;
        if ('lt' in cond && !(new Date(val).getTime() < new Date(cond.lt).getTime())) return false;
        if ('gt' in cond && !(val && new Date(val).getTime() > new Date(cond.gt).getTime())) return false;
        if ('lte' in cond && !(val && new Date(val).getTime() <= new Date(cond.lte).getTime())) return false;
        if ('gte' in cond && !(val && new Date(val).getTime() >= new Date(cond.gte).getTime())) return false;
      } else if (val !== v) {
        return false;
      }
    }
    return true;
  }

  function hydrate(b: any) {
    return {
      ...b,
      service: serviceObj,
      provider: providerObj,
      customer: customers[b.customerId] || customers[TEST_CUSTOMER.userId],
      payment: null,
    };
  }

  const allDayRules = [
    'SUNDAY',
    'MONDAY',
    'TUESDAY',
    'WEDNESDAY',
    'THURSDAY',
    'FRIDAY',
    'SATURDAY',
  ].map((dayOfWeek, i) => ({
    id: `rule_conc_${i}`,
    providerId,
    dayOfWeek,
    startTime: '00:00',
    endTime: '23:59',
    slotDurationMinutes: 60,
    isActive: true,
  }));

  function makeDbProxy(store: any[], activeTxLog?: string[]) {
    return {
      $queryRaw: async (strings: TemplateStringsArray, ...values: any[]) => {
        const sql = strings.join('?');
        if (sql.includes('pg_advisory_xact_lock')) {
          const lockKey = String(values[0] || '');
          events.push(`lock:${lockKey}`);
          activeTxLog?.push(`lock:${lockKey}`);
        }
        return [{ pg_advisory_xact_lock: '' }];
      },
      provider: {
        findUnique: async (args: any) => (args?.where?.id === providerId ? providerObj : null),
      },
      service: {
        findFirst: async (args: any) =>
          args?.where?.id === serviceId && args?.where?.providerId === providerId ? serviceObj : null,
      },
      availabilityRule: {
        findMany: async (args: any) =>
          args?.where?.providerId === providerId ? allDayRules : [],
      },
      availabilityException: {
        findMany: async () => [],
      },
      booking: {
        findUnique: async (args: any) => {
          const found = store.find((b) => b.id === args?.where?.id);
          return found ? hydrate(found) : null;
        },
        findFirst: async (args: any) => {
          activeTxLog?.push('findFirst');
          // Micro delay to expose non-locked races if lock serialization were absent
          await new Promise((r) => setTimeout(r, 3));
          const found = store.find((b) => matchesWhere(b, args?.where));
          return found ? hydrate(found) : null;
        },
        create: async (args: any) => {
          activeTxLog?.push('create');
          await new Promise((r) => setTimeout(r, 3));
          // Simulate PostgreSQL GiST exclusion constraint for confirmed/in_progress overlaps
          if (['confirmed', 'in_progress'].includes(args.data.status)) {
            const overlap = store.find(
              (b) =>
                b.providerId === args.data.providerId &&
                ['confirmed', 'in_progress'].includes(b.status) &&
                new Date(b.startTs).getTime() < new Date(args.data.endTs).getTime() &&
                new Date(b.endTs).getTime() > new Date(args.data.startTs).getTime()
            );
            if (overlap) {
              const err: any = new Error('conflicting key value violates exclusion constraint "no_overlapping_bookings"');
              err.code = '23P01';
              throw err;
            }
          }
          bookingSeq += 1;
          const row = {
            id: `bkg_conc_${bookingSeq}`,
            notes: null,
            cancellationReason: null,
            cancelledAt: null,
            heldUntil: null,
            createdAt: new Date(),
            updatedAt: new Date(),
            ...args.data,
          };
          store.push(row);
          return hydrate(row);
        },
        update: async (args: any) => {
          activeTxLog?.push('update');
          const idx = store.findIndex((b) => b.id === args?.where?.id);
          if (idx === -1) throw new Error('Record not found');
          const updated = { ...store[idx], ...args.data, updatedAt: new Date() };
          if (['confirmed', 'in_progress'].includes(updated.status)) {
            const overlap = store.find(
              (b) =>
                b.id !== updated.id &&
                b.providerId === updated.providerId &&
                ['confirmed', 'in_progress'].includes(b.status) &&
                new Date(b.startTs).getTime() < new Date(updated.endTs).getTime() &&
                new Date(b.endTs).getTime() > new Date(updated.startTs).getTime()
            );
            if (overlap) {
              const err: any = new Error('conflicting key value violates exclusion constraint "no_overlapping_bookings"');
              err.code = '23P01';
              throw err;
            }
          }
          store[idx] = updated;
          return hydrate(updated);
        },
        updateMany: async (args: any) => {
          activeTxLog?.push('updateMany');
          let count = 0;
          for (let i = 0; i < store.length; i++) {
            if (matchesWhere(store[i], args?.where)) {
              store[i] = { ...store[i], ...args.data, updatedAt: new Date() };
              count += 1;
            }
          }
          return { count };
        },
      },
      notification: {
        create: async (args: any) => ({ id: 'notif_1', ...args.data }),
      },
      auditLog: {
        create: async (args: any) => ({ id: 'audit_1', ...args.data }),
      },
    };
  }

  beforeEach(() => {
    bookings = [];
    bookingSeq = 0;
    lockQueues = new Map();
    events = [];

    const rootProxy = makeDbProxy(bookings);
    prisma.$queryRaw = rootProxy.$queryRaw as any;
    prisma.provider.findUnique = rootProxy.provider.findUnique as any;
    prisma.service.findFirst = rootProxy.service.findFirst as any;
    prisma.booking.findUnique = rootProxy.booking.findUnique as any;
    prisma.booking.findFirst = rootProxy.booking.findFirst as any;
    prisma.booking.create = rootProxy.booking.create as any;
    prisma.booking.update = rootProxy.booking.update as any;
    prisma.booking.updateMany = rootProxy.booking.updateMany as any;
    prisma.availabilityRule.findMany = rootProxy.availabilityRule.findMany as any;
    prisma.availabilityException.findMany = rootProxy.availabilityException.findMany as any;
    prisma.notification.create = rootProxy.notification.create as any;
    prisma.auditLog.create = rootProxy.auditLog.create as any;

    // Transactional isolation with per-provider advisory lock serialization & rollback on error
    prisma.$transaction = (async (fn: any) => {
      const prev = lockQueues.get(providerId) || Promise.resolve();
      let release!: () => void;
      const gate = new Promise<void>((res) => {
        release = res;
      });
      lockQueues.set(providerId, prev.then(() => gate));

      await prev;
      const snapshot = bookings.map((b) => ({ ...b }));
      const txLog: string[] = [];
      const txProxy = makeDbProxy(bookings, txLog);

      try {
        const result = await fn(txProxy);
        // Verify advisory lock was acquired BEFORE any findFirst/create/update inside the transaction
        const lockIdx = txLog.findIndex((e) => e.startsWith('lock:'));
        const firstWriteOrConflict = txLog.findIndex((e) => e !== txLog[lockIdx] && !e.startsWith('lock:'));
        if (firstWriteOrConflict !== -1) {
          assert.ok(
            lockIdx !== -1 && lockIdx < firstWriteOrConflict,
            `Expected advisory lock before DB conflict check/write, log was: ${txLog.join(',')}`
          );
        }
        return result;
      } catch (err) {
        // Roll back uncommitted store mutations on thrown error
        bookings.splice(0, bookings.length, ...snapshot);
        throw err;
      } finally {
        release();
      }
    }) as any;
  });

  afterEach(() => {
    prisma.$transaction = originalTransaction;
    prisma.$queryRaw = originalQueryRaw;
    prisma.provider.findUnique = originalProviderFindUnique;
    prisma.service.findFirst = originalServiceFindFirst;
    prisma.booking.findFirst = originalBookingFindFirst;
    prisma.booking.findUnique = originalBookingFindUnique;
    prisma.booking.create = originalBookingCreate;
    prisma.booking.update = originalBookingUpdate;
    prisma.booking.updateMany = originalBookingUpdateMany;
    prisma.availabilityRule.findMany = originalAvailabilityRuleFindMany;
    prisma.availabilityException.findMany = originalAvailabilityExceptionFindMany;
    prisma.notification.create = originalNotificationCreate;
    prisma.auditLog.create = originalAuditLogCreate;
  });

  const futureSlot = (hoursOffset: number, durationHours = 1) => {
    // Anchor slots within a deterministic future IST day starting at 01:00 IST so
    // adding up to 22 hours never crosses IST midnight (preserving single-day rule).
    const baseDate = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(Date.now() + 2 * 86400_000));
    const istMidnight = new Date(`${baseDate}T00:00:00+05:30`);
    const offsetInDay = (hoursOffset % 20) + 1; // 01:00 to 20:00 IST
    const dayBump = Math.floor(hoursOffset / 20);
    const start = new Date(istMidnight.getTime() + (dayBump * 24 + offsetInDay) * 3600_000);
    const end = new Date(start.getTime() + durationHours * 3600_000);
    return { startTs: start.toISOString(), endTs: end.toISOString() };
  };

  it('1. Two customers requesting the same slot simultaneously: only one succeeds', async () => {
    const slot = futureSlot(24, 1);
    const [r1, r2] = await Promise.all([
      client({
        method: 'POST',
        url: '/api/v1/bookings/hold',
        headers: customerAuthHeader(),
        body: { providerId, serviceId, ...slot },
      }),
      client({
        method: 'POST',
        url: '/api/v1/bookings/hold',
        headers: customer2AuthHeader(),
        body: { providerId, serviceId, ...slot },
      }),
    ]);

    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    assert.deepEqual(statuses, [201, 409]);
    const conflict = r1.status === 409 ? r1 : r2;
    assert.equal(conflict.body.error?.code, 'SLOT_CONFLICT');
    assert.equal(bookings.length, 1);
  });

  it('2. Two customers requesting overlapping slots simultaneously: only one succeeds', async () => {
    const slotA = futureSlot(26, 1); // T+26 to T+27
    const slotB = {
      startTs: new Date(new Date(slotA.startTs).getTime() + 30 * 60_000).toISOString(),
      endTs: new Date(new Date(slotA.endTs).getTime() + 30 * 60_000).toISOString(),
    }; // T+26:30 to T+27:30

    const [r1, r2] = await Promise.all([
      client({
        method: 'POST',
        url: '/api/v1/bookings/hold',
        headers: customerAuthHeader(),
        body: { providerId, serviceId, ...slotA },
      }),
      client({
        method: 'POST',
        url: '/api/v1/bookings/hold',
        headers: customer2AuthHeader(),
        body: { providerId, serviceId, ...slotB },
      }),
    ]);

    assert.deepEqual([r1.status, r2.status].sort((a, b) => a - b), [201, 409]);
    assert.equal(bookings.length, 1);
  });

  it('3. Two customers requesting adjacent non-overlapping slots: both succeed', async () => {
    const slot1 = futureSlot(28, 1);
    const slot2 = futureSlot(29, 1); // Starts exactly where slot1 ends

    const [r1, r2] = await Promise.all([
      client({
        method: 'POST',
        url: '/api/v1/bookings',
        headers: customerAuthHeader(),
        body: { providerId, serviceId, ...slot1, customerAddress: 'Andheri East, Mumbai' },
      }),
      client({
        method: 'POST',
        url: '/api/v1/bookings',
        headers: customer2AuthHeader(),
        body: { providerId, serviceId, ...slot2, customerAddress: 'Andheri West, Mumbai' },
      }),
    ]);

    assert.equal(r1.status, 201);
    assert.equal(r2.status, 201);
    assert.equal(bookings.length, 2);
  });

  it('4. A valid pending hold blocks another customer overlapping booking', async () => {
    const slot = futureSlot(30, 1);
    const holdRes = await client({
      method: 'POST',
      url: '/api/v1/bookings/hold',
      headers: customerAuthHeader(),
      body: { providerId, serviceId, ...slot },
    });
    assert.equal(holdRes.status, 201);

    const directRes = await client({
      method: 'POST',
      url: '/api/v1/bookings',
      headers: customer2AuthHeader(),
      body: { providerId, serviceId, ...slot, customerAddress: 'Bandra, Mumbai' },
    });
    assert.equal(directRes.status, 409);
    assert.equal(directRes.body.error?.code, 'SLOT_CONFLICT');
  });

  it('5. An expired hold does not block a new booking and cannot be confirmed after expiry', async () => {
    const slot = futureSlot(32, 1);
    bookings.push({
      id: 'bkg_expired_hold_1',
      bookingNumber: 'BW-111111-111',
      customerId: TEST_CUSTOMER.userId,
      providerId,
      serviceId,
      status: 'pending',
      startTs: new Date(slot.startTs),
      endTs: new Date(slot.endTs),
      totalAmount: 499,
      customerAddress: 'Pending',
      heldUntil: new Date(Date.now() - 60_000), // Already expired
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    // Confirming the expired hold must fail with 410 and persist status = 'expired'
    const confirmExpiredRes = await client({
      method: 'POST',
      url: '/api/v1/bookings',
      headers: customerAuthHeader(),
      body: {
        providerId,
        serviceId,
        ...slot,
        slotHoldId: 'bkg_expired_hold_1',
        customerAddress: 'Late address, Mumbai',
      },
    });
    assert.equal(confirmExpiredRes.status, 410);
    assert.equal(confirmExpiredRes.body.error?.code, 'HOLD_EXPIRED');
    assert.equal(bookings[0].status, 'expired');

    // Another customer can immediately book the slot
    const newBookingRes = await client({
      method: 'POST',
      url: '/api/v1/bookings',
      headers: customer2AuthHeader(),
      body: { providerId, serviceId, ...slot, customerAddress: 'Dadar, Mumbai' },
    });
    assert.equal(newBookingRes.status, 201);
  });

  it('6. Two simultaneous confirmations of one hold cannot create inconsistent results', async () => {
    const slot = futureSlot(34, 1);
    const holdRes = await client({
      method: 'POST',
      url: '/api/v1/bookings/hold',
      headers: customerAuthHeader(),
      body: { providerId, serviceId, ...slot },
    });
    assert.equal(holdRes.status, 201);
    const holdId = holdRes.body.data.holdId;

    const [c1, c2] = await Promise.all([
      client({
        method: 'POST',
        url: '/api/v1/bookings',
        headers: customerAuthHeader(),
        body: { providerId, serviceId, ...slot, slotHoldId: holdId, customerAddress: 'Powai, Mumbai' },
      }),
      client({
        method: 'POST',
        url: '/api/v1/bookings',
        headers: customerAuthHeader(),
        body: { providerId, serviceId, ...slot, slotHoldId: holdId, customerAddress: 'Powai, Mumbai' },
      }),
    ]);

    assert.deepEqual([c1.status, c2.status].sort((a, b) => a - b), [200, 409]);
    assert.equal(bookings.filter((b) => b.status === 'confirmed').length, 1);
  });

  it('7. Direct booking cannot race with a temporary hold', async () => {
    const slot = futureSlot(36, 1);
    const [holdRes, directRes] = await Promise.all([
      client({
        method: 'POST',
        url: '/api/v1/bookings/hold',
        headers: customerAuthHeader(),
        body: { providerId, serviceId, ...slot },
      }),
      client({
        method: 'POST',
        url: '/api/v1/bookings',
        headers: customer2AuthHeader(),
        body: { providerId, serviceId, ...slot, customerAddress: 'Juhu, Mumbai' },
      }),
    ]);

    assert.deepEqual([holdRes.status, directRes.status].sort((a, b) => a - b), [201, 409]);
    assert.equal(bookings.length, 1);
  });

  it('8. Rescheduling cannot create an overlap and ignores expired holds', async () => {
    const slotA = futureSlot(40, 1);
    const slotB = futureSlot(42, 1);

    const bA = await client({
      method: 'POST',
      url: '/api/v1/bookings',
      headers: customerAuthHeader(),
      body: { providerId, serviceId, ...slotA, customerAddress: 'Malad, Mumbai' },
    });
    const bB = await client({
      method: 'POST',
      url: '/api/v1/bookings',
      headers: customer2AuthHeader(),
      body: { providerId, serviceId, ...slotB, customerAddress: 'Goregaon, Mumbai' },
    });
    assert.equal(bA.status, 201);
    assert.equal(bB.status, 201);

    // Reschedule A into occupied B -> 409 SLOT_CONFLICT
    const conflictRes = await client({
      method: 'POST',
      url: `/api/v1/bookings/${bA.body.data.id}/reschedule`,
      headers: customerAuthHeader(),
      body: { newStartTs: slotB.startTs, newEndTs: slotB.endTs, reason: 'Moving time' },
    });
    assert.equal(conflictRes.status, 409);
    assert.equal(conflictRes.body.error?.code, 'SLOT_CONFLICT');

    // Expired hold on slotC should NOT block rescheduling A -> slotC
    const slotC = futureSlot(44, 1);
    bookings.push({
      id: 'bkg_expired_in_slotC',
      bookingNumber: 'BW-222222-222',
      customerId: TEST_CUSTOMER_2.userId,
      providerId,
      serviceId,
      status: 'pending',
      startTs: new Date(slotC.startTs),
      endTs: new Date(slotC.endTs),
      totalAmount: 499,
      customerAddress: 'Pending',
      heldUntil: new Date(Date.now() - 5000),
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const okRes = await client({
      method: 'POST',
      url: `/api/v1/bookings/${bA.body.data.id}/reschedule`,
      headers: customerAuthHeader(),
      body: { newStartTs: slotC.startTs, newEndTs: slotC.endTs, reason: 'Customer requested evening' },
    });
    assert.equal(okRes.status, 200);
    assert.ok(okRes.body.data.notes?.includes('[Rescheduled]: Customer requested evening'));
  });

  it('9. Cancellation racing with confirmation produces a consistent final status', async () => {
    const slot = futureSlot(46, 1);
    const holdRes = await client({
      method: 'POST',
      url: '/api/v1/bookings/hold',
      headers: customerAuthHeader(),
      body: { providerId, serviceId, ...slot },
    });
    const holdId = holdRes.body.data.holdId;

    const [confirmRes, cancelRes] = await Promise.all([
      client({
        method: 'POST',
        url: '/api/v1/bookings',
        headers: customerAuthHeader(),
        body: { providerId, serviceId, ...slot, slotHoldId: holdId, customerAddress: 'Kurla, Mumbai' },
      }),
      client({
        method: 'POST',
        url: `/api/v1/bookings/${holdId}/cancel`,
        headers: providerAuthHeader(),
        body: { reason: 'Provider unavailable on emergency' },
      }),
    ]);

    const finalBooking = bookings.find((b) => b.id === holdId);
    if (confirmRes.status === 200 && cancelRes.status === 200) {
      // Confirm won lock first, then cancel cancelled the confirmed booking
      assert.equal(finalBooking.status, 'cancelled');
    } else {
      // Cancel won lock first, so confirmation saw cancelled state and aborted with 409
      assert.equal(cancelRes.status, 200);
      assert.equal(confirmRes.status, 409);
      assert.equal(confirmRes.body.error?.code, 'BOOKING_CANCELLED');
      assert.equal(finalBooking.status, 'cancelled');
    }
  });

  it('10. Provider acceptance cannot create overlapping confirmed bookings', async () => {
    const slot = futureSlot(48, 1);
    // Insert a pending booking and a confirmed booking on the same slot (simulating legacy pre-lock conflict)
    bookings.push(
      {
        id: 'bkg_pending_accept',
        bookingNumber: 'BW-333333-111',
        customerId: TEST_CUSTOMER.userId,
        providerId,
        serviceId,
        status: 'pending',
        startTs: new Date(slot.startTs),
        endTs: new Date(slot.endTs),
        totalAmount: 499,
        customerAddress: 'Colaba, Mumbai',
        heldUntil: new Date(Date.now() + 300_000),
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: 'bkg_already_confirmed',
        bookingNumber: 'BW-444444-222',
        customerId: TEST_CUSTOMER_2.userId,
        providerId,
        serviceId,
        status: 'confirmed',
        startTs: new Date(slot.startTs),
        endTs: new Date(slot.endTs),
        totalAmount: 499,
        customerAddress: 'Worli, Mumbai',
        heldUntil: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      }
    );

    const acceptRes = await client({
      method: 'POST',
      url: '/api/v1/bookings/bkg_pending_accept/accept',
      headers: providerAuthHeader(),
    });
    assert.equal(acceptRes.status, 409);
    assert.equal(acceptRes.body.error?.code, 'SLOT_CONFLICT');
    assert.equal(bookings.find((b) => b.id === 'bkg_pending_accept')?.status, 'pending');
  });

  it('11. Completed and cancelled bookings no longer block slots', async () => {
    const slotCancelled = futureSlot(50, 1);
    const slotCompleted = futureSlot(52, 1);

    bookings.push(
      {
        id: 'bkg_done_cancelled',
        bookingNumber: 'BW-555555-111',
        customerId: TEST_CUSTOMER.userId,
        providerId,
        serviceId,
        status: 'cancelled',
        startTs: new Date(slotCancelled.startTs),
        endTs: new Date(slotCancelled.endTs),
        totalAmount: 499,
        customerAddress: 'Bandra, Mumbai',
        heldUntil: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: 'bkg_done_completed',
        bookingNumber: 'BW-666666-222',
        customerId: TEST_CUSTOMER.userId,
        providerId,
        serviceId,
        status: 'completed',
        startTs: new Date(slotCompleted.startTs),
        endTs: new Date(slotCompleted.endTs),
        totalAmount: 499,
        customerAddress: 'Bandra, Mumbai',
        heldUntil: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      }
    );

    const resCancelledSlot = await client({
      method: 'POST',
      url: '/api/v1/bookings',
      headers: customer2AuthHeader(),
      body: { providerId, serviceId, ...slotCancelled, customerAddress: 'Bandra West, Mumbai' },
    });
    const resCompletedSlot = await client({
      method: 'POST',
      url: '/api/v1/bookings',
      headers: customer2AuthHeader(),
      body: { providerId, serviceId, ...slotCompleted, customerAddress: 'Bandra West, Mumbai' },
    });

    assert.equal(resCancelledSlot.status, 201);
    assert.equal(resCompletedSlot.status, 201);
  });

  it('12. PostgreSQL 23P01 exclusion violation is mapped to HTTP 409 SLOT_CONFLICT', async () => {
    const slot = futureSlot(54, 1);
    const originalTx = prisma.$transaction;
    prisma.$transaction = (async () => {
      const err: any = new Error('conflicting key value violates exclusion constraint "no_overlapping_bookings"');
      err.code = '23P01';
      throw err;
    }) as any;

    try {
      const directRes = await client({
        method: 'POST',
        url: '/api/v1/bookings',
        headers: customerAuthHeader(),
        body: { providerId, serviceId, ...slot, customerAddress: 'Chembur, Mumbai' },
      });
      assert.equal(directRes.status, 409);
      assert.equal(directRes.body.error?.code, 'SLOT_CONFLICT');

      const holdRes = await client({
        method: 'POST',
        url: '/api/v1/bookings/hold',
        headers: customerAuthHeader(),
        body: { providerId, serviceId, ...slot },
      });
      assert.equal(holdRes.status, 409);
      assert.equal(holdRes.body.error?.code, 'SLOT_CONFLICT');
    } finally {
      prisma.$transaction = originalTx;
    }
  });

  it('13. Same-customer duplicate hold is idempotent on exact match and blocks different overlapping hold', async () => {
    const slotA = futureSlot(2, 1); // 03:00-04:00 IST
    const firstHold = await client({
      method: 'POST',
      url: '/api/v1/bookings/hold',
      headers: customerAuthHeader(),
      body: { providerId, serviceId, ...slotA },
    });
    assert.equal(firstHold.status, 201);
    const holdId = firstHold.body.data.holdId;

    const retryHold = await client({
      method: 'POST',
      url: '/api/v1/bookings/hold',
      headers: customerAuthHeader(),
      body: { providerId, serviceId, ...slotA },
    });
    assert.equal(retryHold.status, 200);
    assert.equal(retryHold.body.data.holdId, holdId);
    assert.equal(retryHold.body.data.reused, true);
    assert.equal(bookings.length, 1);

    const overlappingSlot = {
      startTs: new Date(new Date(slotA.startTs).getTime() + 30 * 60_000).toISOString(),
      endTs: new Date(new Date(slotA.endTs).getTime() + 30 * 60_000).toISOString(),
    };
    const dupRes = await client({
      method: 'POST',
      url: '/api/v1/bookings/hold',
      headers: customerAuthHeader(),
      body: { providerId, serviceId, ...overlappingSlot },
    });
    assert.equal(dupRes.status, 409);
    assert.equal(dupRes.body.error?.code, 'DUPLICATE_HOLD');
    assert.equal(bookings.length, 1);
  });

  it('14. Direct booking expires same-customer overlapping active hold cleanly and blocks provider /accept on unconfirmed checkout hold', async () => {
    const slot = futureSlot(4, 1);
    const holdRes = await client({
      method: 'POST',
      url: '/api/v1/bookings/hold',
      headers: customerAuthHeader(),
      body: { providerId, serviceId, ...slot },
    });
    assert.equal(holdRes.status, 201);
    const holdId = holdRes.body.data.holdId;

    // Provider cannot prematurely accept an unconfirmed checkout hold
    const acceptHoldRes = await client({
      method: 'POST',
      url: `/api/v1/bookings/${holdId}/accept`,
      headers: providerAuthHeader(),
    });
    assert.equal(acceptHoldRes.status, 409);
    assert.equal(acceptHoldRes.body.error?.code, 'HOLD_PENDING_CHECKOUT');

    // Same customer switching to direct booking expires redundant hold and confirms atomically
    const directRes = await client({
      method: 'POST',
      url: '/api/v1/bookings',
      headers: customerAuthHeader(),
      body: { providerId, serviceId, ...slot, customerAddress: 'Linking Road, Bandra' },
    });
    assert.equal(directRes.status, 201);
    assert.equal(bookings.find((b) => b.id === holdId)?.status, 'expired');
    assert.equal(bookings.filter((b) => b.status === 'confirmed').length, 1);
  });
});
