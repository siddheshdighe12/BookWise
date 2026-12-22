process.env.NODE_ENV = 'test';
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import app from '../../src/index';
import { createTestClient } from '../helpers/test-client';
import { prisma } from '../../src/config/prisma';
import { customerAuthHeader, providerAuthHeader, generateTestAccessToken } from '../helpers/auth-helper';

const client = createTestClient(app);

describe('Canonical Booking Detail API Security & Error Handling (GET /api/v1/bookings/:id)', () => {
  const originalFindUnique = prisma.booking.findUnique;

  const sampleBooking = {
    id: 'booking-uuid-123',
    bookingNumber: 'BW-617545-372',
    customerId: 'usr_cust_owner',
    status: 'confirmed',
    startTs: new Date('2026-12-21T05:30:00.000Z'),
    endTs: new Date('2026-12-21T06:00:00.000Z'),
    totalAmount: 299,
    customerAddress: 'Andheri West, Mumbai',
    service: { id: 'srv-1', title: 'vani electrical service', durationMinutes: 30, price: 299 },
    provider: {
      id: 'prov-1',
      userId: 'usr_prov_owner',
      businessName: 'Shree Ganesh Electrical Works',
      address: 'Shop 4, Andheri West',
      city: 'Mumbai',
      latitude: 19.1363,
      longitude: 72.8277,
      ratingAverage: 4.8,
    },
    customer: {
      id: 'usr_cust_owner',
      name: 'Aditya',
      phone: null,
      email: 'aditya@example.com',
    },
    payment: null,
    review: null,
  };

  beforeEach(() => {
    prisma.booking.findUnique = (async (args: any) => {
      if (args?.where?.id === sampleBooking.id) {
        return sampleBooking;
      }
      return null;
    }) as any;
  });

  afterEach(() => {
    prisma.booking.findUnique = originalFindUnique;
  });

  it('allows owning customer and owning provider to retrieve booking details', async () => {
    const custRes = await client({
      method: 'GET',
      url: `/api/v1/bookings/${sampleBooking.id}`,
      headers: customerAuthHeader({ userId: 'usr_cust_owner' }),
    });
    assert.equal(custRes.status, 200);
    assert.equal(custRes.body.data.bookingNumber, 'BW-617545-372');

    const provRes = await client({
      method: 'GET',
      url: `/api/v1/bookings/${sampleBooking.id}`,
      headers: providerAuthHeader({ userId: 'usr_prov_owner' }),
    });
    assert.equal(provRes.status, 200);
    assert.equal(provRes.body.data.id, sampleBooking.id);
  });

  it('forbids another customer from accessing the booking (403 FORBIDDEN)', async () => {
    const otherToken = generateTestAccessToken({
      userId: 'usr_other_customer',
      email: 'other@example.com',
      role: 'CUSTOMER',
      name: 'Other',
    });

    const res = await client({
      method: 'GET',
      url: `/api/v1/bookings/${sampleBooking.id}`,
      headers: { Authorization: `Bearer ${otherToken}` },
    });
    assert.equal(res.status, 403);
    assert.equal(res.body.error?.code, 'FORBIDDEN');
  });

  it('returns 404 NOT_FOUND for invalid or missing booking ID', async () => {
    const res = await client({
      method: 'GET',
      url: '/api/v1/bookings/nonexistent-booking-id',
      headers: customerAuthHeader({ userId: 'usr_cust_owner' }),
    });
    assert.equal(res.status, 404);
    assert.equal(res.body.error?.code, 'NOT_FOUND');
  });

  it('returns 503 DATABASE_UNAVAILABLE when Prisma fails due to connection outage', async () => {
    prisma.booking.findUnique = (async () => {
      const err: any = new Error("Can't reach database server");
      err.code = 'P1001';
      throw err;
    }) as any;

    const res = await client({
      method: 'GET',
      url: `/api/v1/bookings/${sampleBooking.id}`,
      headers: customerAuthHeader({ userId: 'usr_cust_owner' }),
    });
    assert.equal(res.status, 503);
    assert.equal(res.body.error?.code, 'DATABASE_UNAVAILABLE');
  });
});
