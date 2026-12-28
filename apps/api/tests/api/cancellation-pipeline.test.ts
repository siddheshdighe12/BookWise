process.env.NODE_ENV = 'test';
import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import app from '../../src/index';
import { createTestClient } from '../helpers/test-client';
import { prisma } from '../../src/config/prisma';
import {
  TEST_CUSTOMER,
  TEST_CUSTOMER_2,
  TEST_PROVIDER,
  TEST_ADMIN,
  customerAuthHeader,
  customer2AuthHeader,
  providerAuthHeader,
  adminAuthHeader,
} from '../helpers/auth-helper';

const client = createTestClient(app);

describe('Booking Cancellation Pipeline Audit (/api/v1/bookings/:id/cancel)', () => {
  const originalBookingFindUnique = prisma.booking.findUnique;
  const originalBookingFindMany = prisma.booking.findMany;
  const originalBookingUpdateMany = prisma.booking.updateMany;
  const originalNotificationCreate = prisma.notification.create;
  const originalAuditLogCreate = prisma.auditLog.create;
  const originalAuditLogFindMany = prisma.auditLog.findMany;
  const originalProviderFindUnique = prisma.provider.findUnique;
  const originalTransaction = prisma.$transaction;
  const originalQueryRaw = prisma.$queryRaw;
  let lockChain = Promise.resolve();

  let storedBooking: any;
  let createdNotifications: any[] = [];
  let createdAuditLogs: any[] = [];

  const resetFixtures = (overrides?: Partial<any>) => {
    createdNotifications = [];
    createdAuditLogs = [];
    storedBooking = {
      id: 'bkg_cancel_pipeline_001',
      bookingNumber: 'BW-617545-372',
      customerId: TEST_CUSTOMER.userId,
      providerId: 'prov_cancel_001',
      serviceId: 'srv_cancel_001',
      status: 'confirmed',
      startTs: new Date('2026-12-22T05:30:00.000Z'),
      endTs: new Date('2026-12-22T06:00:00.000Z'),
      totalAmount: 299,
      customerAddress: '#402, Sea View Apartments, Linking Road, Mumbai',
      notes: null,
      cancellationReason: null,
      cancelledAt: null,
      heldUntil: null,
      createdAt: new Date('2026-12-20T10:00:00.000Z'),
      updatedAt: new Date('2026-12-20T10:00:00.000Z'),
      customer: {
        id: TEST_CUSTOMER.userId,
        name: 'Aditya Sharma',
        email: TEST_CUSTOMER.email,
        phone: '+91 98765 10001',
      },
      provider: {
        id: 'prov_cancel_001',
        userId: TEST_PROVIDER.userId,
        businessName: 'Shree Ganesh Electrical Works',
        address: 'Andheri West, Mumbai',
        city: 'Mumbai',
        latitude: 19.136,
        longitude: 72.829,
        ratingAverage: 4.9,
        user: {
          id: TEST_PROVIDER.userId,
          name: 'Ganesh Sawant',
          email: TEST_PROVIDER.email,
        },
      },
      service: {
        id: 'srv_cancel_001',
        title: 'vani electrical service',
        durationMinutes: 30,
        price: 299,
      },
      payment: null,
      review: null,
      ...(overrides || {}),
    };
  };

  before(() => {
    prisma.booking.findUnique = (async (args: any) => {
      if (args?.where?.id === storedBooking?.id) {
        return { ...storedBooking };
      }
      return null;
    }) as any;

    prisma.booking.findMany = (async (args: any) => {
      // Simulate availability query filtering out cancelled bookings
      const allowedStatuses = args?.where?.status?.in;
      if (Array.isArray(allowedStatuses)) {
        return allowedStatuses.includes(storedBooking.status) ? [{ ...storedBooking }] : [];
      }
      return [{ ...storedBooking }];
    }) as any;

    prisma.booking.updateMany = (async (args: any) => {
      const allowedStatuses: string[] = args?.where?.status?.in || [];
      if (
        args?.where?.id === storedBooking.id &&
        allowedStatuses.includes(storedBooking.status)
      ) {
        storedBooking = {
          ...storedBooking,
          ...args.data,
        };
        return { count: 1 };
      }
      return { count: 0 };
    }) as any;

    prisma.notification.create = (async (args: any) => {
      const record = {
        id: `notif_${createdNotifications.length + 1}`,
        ...args.data,
        isRead: false,
        createdAt: new Date(),
      };
      createdNotifications.push(record);
      return record;
    }) as any;

    prisma.auditLog.create = (async (args: any) => {
      const entry = {
        id: `audit_${createdAuditLogs.length + 1}`,
        ...args.data,
        createdAt: new Date(),
      };
      createdAuditLogs.push(entry);
      return entry;
    }) as any;

    prisma.auditLog.findMany = (async (args: any) => {
      const ids: string[] = args?.where?.entityId?.in || [];
      return createdAuditLogs.filter(
        (log) => log.action === 'BOOKING_CANCELLED' && ids.includes(log.entityId)
      );
    }) as any;

    prisma.provider.findUnique = (async (args: any) => {
      if (args?.where?.id === storedBooking.providerId) {
        return {
          id: storedBooking.providerId,
          isVerified: true,
          availabilityRules: [
            { dayOfWeek: 'TUESDAY', startTime: '09:00', endTime: '18:00', isActive: true },
          ],
          availabilityExceptions: [],
        };
      }
      return null;
    }) as any;

    prisma.$queryRaw = (async () => [{ pg_advisory_xact_lock: '' }]) as any;
    prisma.$transaction = (async (fn: any) => {
      // Serialize concurrent mocked transactions just like PostgreSQL advisory lock
      const next = lockChain.then(() => fn(prisma));
      lockChain = next.then(
        () => undefined,
        () => undefined
      );
      return next;
    }) as any;
  });

  after(() => {
    prisma.booking.findUnique = originalBookingFindUnique;
    prisma.booking.findMany = originalBookingFindMany;
    prisma.booking.updateMany = originalBookingUpdateMany;
    prisma.notification.create = originalNotificationCreate;
    prisma.auditLog.create = originalAuditLogCreate;
    prisma.auditLog.findMany = originalAuditLogFindMany;
    prisma.provider.findUnique = originalProviderFindUnique;
    prisma.$transaction = originalTransaction;
    prisma.$queryRaw = originalQueryRaw;
  });

  beforeEach(() => {
    resetFixtures();
  });

  it('provider cancels booking -> customer notified with provider name & reason, provider gets confirmation (never attributed to customer)', async () => {
    const res = await client({
      method: 'POST',
      url: `/api/v1/bookings/${storedBooking.id}/cancel`,
      headers: providerAuthHeader(),
      body: {
        reason: 'Technician unavailable due to family emergency',
        // Attempted client spoofing must be ignored
        actor: 'CUSTOMER',
        role: 'CUSTOMER',
      },
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.status, 'cancelled');
    assert.equal(res.body.data.cancelledByRole, 'PROVIDER');
    assert.equal(res.body.data.cancelledByName, 'Shree Ganesh Electrical Works');
    assert.equal(
      res.body.data.cancellationReason,
      'Technician unavailable due to family emergency'
    );

    // Check notifications
    assert.equal(createdNotifications.length, 2);

    const customerNotif = createdNotifications.find((n) => n.userId === TEST_CUSTOMER.userId);
    const providerNotif = createdNotifications.find((n) => n.userId === TEST_PROVIDER.userId);

    assert.ok(customerNotif, 'Customer notification must exist');
    assert.equal(customerNotif.title, 'Booking Cancelled by Provider');
    assert.equal(
      customerNotif.message,
      'Shree Ganesh Electrical Works cancelled booking #BW-617545-372. Reason: Technician unavailable due to family emergency.'
    );
    assert.equal(customerNotif.link, `/bookings/${storedBooking.id}`);

    assert.ok(providerNotif, 'Provider confirmation notification must exist');
    assert.equal(providerNotif.title, 'Booking Cancellation Confirmed');
    assert.equal(
      providerNotif.message,
      'Booking #BW-617545-372 has been cancelled successfully.'
    );
    assert.ok(
      !providerNotif.message.toLowerCase().includes('by customer'),
      'Provider cancellation must never say "cancelled by customer"'
    );

    // Check AuditLog entry
    assert.equal(createdAuditLogs.length, 1);
    assert.equal(createdAuditLogs[0].action, 'BOOKING_CANCELLED');
    assert.equal(createdAuditLogs[0].entityId, storedBooking.id);
    assert.equal(createdAuditLogs[0].details.cancelledByRole, 'PROVIDER');
    assert.equal(createdAuditLogs[0].details.cancelledByUserId, TEST_PROVIDER.userId);
    assert.equal(createdAuditLogs[0].details.previousStatus, 'confirmed');
    assert.equal(createdAuditLogs[0].details.newStatus, 'cancelled');

    // Check detail & listing endpoints return backend actor metadata
    const detailRes = await client({
      method: 'GET',
      url: `/api/v1/bookings/${storedBooking.id}`,
      headers: customerAuthHeader(),
    });
    assert.equal(detailRes.status, 200);
    assert.equal(detailRes.body.data.cancelledByRole, 'PROVIDER');
    assert.equal(detailRes.body.data.cancelledByName, 'Shree Ganesh Electrical Works');

    const myRes = await client({
      method: 'GET',
      url: '/api/v1/bookings/my',
      headers: customerAuthHeader(),
    });
    assert.equal(myRes.status, 200);
    assert.equal(myRes.body.data[0].cancelledByRole, 'PROVIDER');
  });

  it('customer cancels booking -> customer gets confirmation, provider gets "Booking Cancelled by Customer"', async () => {
    const res = await client({
      method: 'POST',
      url: `/api/v1/bookings/${storedBooking.id}/cancel`,
      headers: customerAuthHeader(),
      body: {
        reason: 'Plans changed and no longer at home',
      },
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.data.cancelledByRole, 'CUSTOMER');
    assert.equal(res.body.data.cancelledByName, 'Aditya Sharma');

    assert.equal(createdNotifications.length, 2);

    const customerNotif = createdNotifications.find((n) => n.userId === TEST_CUSTOMER.userId);
    const providerNotif = createdNotifications.find((n) => n.userId === TEST_PROVIDER.userId);

    assert.equal(customerNotif.title, 'Booking Cancelled');
    assert.equal(
      customerNotif.message,
      'Your booking #BW-617545-372 has been cancelled successfully.'
    );

    assert.equal(providerNotif.title, 'Booking Cancelled by Customer');
    assert.equal(
      providerNotif.message,
      'Aditya Sharma cancelled booking #BW-617545-372.'
    );

    assert.equal(createdAuditLogs.length, 1);
    assert.equal(createdAuditLogs[0].details.cancelledByRole, 'CUSTOMER');
  });

  it('admin cancels booking -> both customer and provider notified identifying administrator and reason', async () => {
    const res = await client({
      method: 'POST',
      url: `/api/v1/bookings/${storedBooking.id}/cancel`,
      headers: adminAuthHeader(),
      body: {
        reason: 'Cancelled by support on mutual request',
      },
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.data.cancelledByRole, 'ADMIN');

    assert.equal(createdNotifications.length, 2);
    for (const notif of createdNotifications) {
      assert.equal(notif.title, 'Booking Cancelled by Administrator');
      assert.ok(notif.message.includes('Cancelled by support on mutual request'));
      assert.ok(notif.message.includes('#BW-617545-372'));
    }

    assert.equal(createdAuditLogs.length, 1);
    assert.equal(createdAuditLogs[0].adminId, TEST_ADMIN.userId);
    assert.equal(createdAuditLogs[0].details.cancelledByRole, 'ADMIN');
  });

  it('rejects unauthorized customer or unrelated provider with 403 FORBIDDEN and creates zero notifications/audits', async () => {
    const unauthCustomerRes = await client({
      method: 'POST',
      url: `/api/v1/bookings/${storedBooking.id}/cancel`,
      headers: customer2AuthHeader(),
      body: { reason: 'Trying to cancel someone else booking' },
    });
    assert.equal(unauthCustomerRes.status, 403);
    assert.equal(unauthCustomerRes.body.error?.code, 'FORBIDDEN');

    const unauthProviderRes = await client({
      method: 'POST',
      url: `/api/v1/bookings/${storedBooking.id}/cancel`,
      headers: providerAuthHeader('usr_unrelated_provider_999'),
      body: { reason: 'Unrelated provider attempting cancel' },
    });
    assert.equal(unauthProviderRes.status, 403);
    assert.equal(unauthProviderRes.body.error?.code, 'FORBIDDEN');

    assert.equal(createdNotifications.length, 0);
    assert.equal(createdAuditLogs.length, 0);
    assert.equal(storedBooking.status, 'confirmed');
  });

  it('prevents concurrent or repeated cancellations and never duplicates notifications or audit logs', async () => {
    const [res1, res2] = await Promise.all([
      client({
        method: 'POST',
        url: `/api/v1/bookings/${storedBooking.id}/cancel`,
        headers: providerAuthHeader(),
        body: { reason: 'First valid provider cancellation' },
      }),
      client({
        method: 'POST',
        url: `/api/v1/bookings/${storedBooking.id}/cancel`,
        headers: customerAuthHeader(),
        body: { reason: 'Concurrent customer cancellation' },
      }),
    ]);

    const statuses = [res1.status, res2.status].sort((a, b) => a - b);
    assert.deepEqual(statuses, [200, 400]);

    // Exactly one winning cancellation produces 2 notifications and 1 audit entry
    assert.equal(createdNotifications.length, 2);
    assert.equal(createdAuditLogs.length, 1);
  });

  it('releases the cancelled booking slot so availability marks the slot open again', async () => {
    // Use a future date (+2 days IST) so the slot is never treated as "in the past"
    const futureIstDate = new Date(Date.now() + 2 * 86400000).toLocaleDateString('en-CA', {
      timeZone: 'Asia/Kolkata',
    });
    const dayName = new Date(`${futureIstDate}T12:00:00+05:30`)
      .toLocaleDateString('en-US', { weekday: 'long', timeZone: 'Asia/Kolkata' })
      .toUpperCase();

    storedBooking.startTs = new Date(`${futureIstDate}T11:00:00+05:30`);
    storedBooking.endTs = new Date(`${futureIstDate}T11:30:00+05:30`);
    prisma.provider.findUnique = (async (args: any) => {
      if (args?.where?.id === storedBooking.providerId) {
        return {
          id: storedBooking.providerId,
          isVerified: true,
          availabilityRules: [
            { dayOfWeek: dayName, startTime: '09:00', endTime: '18:00', slotDurationMinutes: 30, isActive: true },
          ],
          availabilityExceptions: [],
        };
      }
      return null;
    }) as any;

    const beforeCancelAvail = await client({
      method: 'GET',
      url: `/api/v1/providers/${storedBooking.providerId}/availability?date=${futureIstDate}&durationMinutes=30`,
    });
    assert.equal(beforeCancelAvail.status, 200);
    const busySlot = beforeCancelAvail.body.data?.slots?.find((s: any) => s.startTime === '11:00');
    assert.ok(busySlot, '11:00 IST slot should exist before cancel');
    assert.equal(busySlot.isAvailable, false, 'Confirmed slot should be blocked before cancel');

    const cancelRes = await client({
      method: 'POST',
      url: `/api/v1/bookings/${storedBooking.id}/cancel`,
      headers: providerAuthHeader(),
      body: { reason: 'Releasing slot for other customers' },
    });
    assert.equal(cancelRes.status, 200);

    const afterCancelAvail = await client({
      method: 'GET',
      url: `/api/v1/providers/${storedBooking.providerId}/availability?date=${futureIstDate}&durationMinutes=30`,
    });
    assert.equal(afterCancelAvail.status, 200);
    const openSlot = afterCancelAvail.body.data?.slots?.find((s: any) => s.startTime === '11:00');
    assert.ok(openSlot, '11:00 IST slot should exist after cancel');
    assert.equal(openSlot.isAvailable, true, 'Cancelled slot should become available again');
  });
});
