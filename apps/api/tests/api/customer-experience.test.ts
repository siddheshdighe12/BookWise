process.env.NODE_ENV = 'test';
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import app from '../../src/index';
import { createTestClient } from '../helpers/test-client';
import { prisma } from '../../src/config/prisma';
import { customerAuthHeader, generateTestAccessToken } from '../helpers/auth-helper';

const client = createTestClient(app);

describe('Phase 3: Customer Experience APIs (Invoice & Profile)', () => {
  const originalBookingFindUnique = prisma.booking.findUnique;
  const originalUserFindUnique = prisma.user.findUnique;
  const originalUserUpdate = prisma.user.update;

  beforeEach(() => {
    prisma.booking.findUnique = (async (args: any) => {
      if (args?.where?.id === 'bkg-real-1') {
        return {
          id: 'bkg-real-1',
          bookingNumber: 'BW-225585-173',
          customerId: 'usr_cust_test_001',
          status: 'confirmed',
          startTs: new Date('2026-12-21T05:30:00.000Z'),
          endTs: new Date('2026-12-21T06:00:00.000Z'),
          totalAmount: 299,
          customerAddress: 'Andheri West, Mumbai',
          createdAt: new Date('2026-12-18T10:00:00.000Z'),
          service: { title: 'vani electrical service', durationMinutes: 30 },
          provider: {
            userId: 'usr_prov_test_001',
            businessName: 'Shree Ganesh Electrical Works',
            address: 'Shop 4, Andheri West',
            city: 'Mumbai',
            state: 'Maharashtra',
            postalCode: '400053',
          },
          customer: {
            id: 'usr_cust_test_001',
            name: 'Aditya',
            email: 'aditya@example.com',
            phone: null,
          },
          payment: null,
        };
      }
      return null;
    }) as any;

    prisma.user.findUnique = (async (args: any) => {
      if (args?.where?.id === 'usr_cust_test_001') {
        return {
          id: 'usr_cust_test_001',
          email: 'aditya@example.com',
          name: 'Aditya',
          phone: '+919876543210',
          role: 'CUSTOMER',
          avatarUrl: null,
          isVerified: true,
          createdAt: new Date('2026-12-01T00:00:00.000Z'),
        };
      }
      return null;
    }) as any;

    prisma.user.update = (async (args: any) => {
      return {
        id: args.where.id,
        email: 'aditya@example.com',
        name: args.data.name,
        phone: args.data.phone,
        role: 'CUSTOMER',
        avatarUrl: null,
        isVerified: true,
        createdAt: new Date('2026-12-01T00:00:00.000Z'),
      };
    }) as any;
  });

  afterEach(() => {
    prisma.booking.findUnique = originalBookingFindUnique;
    prisma.user.findUnique = originalUserFindUnique;
    prisma.user.update = originalUserUpdate;
  });

  it('GET /api/v1/payments/:bookingId/invoice returns real booking data without fabricated GSTIN or fake paid status', async () => {
    const res = await client({
      method: 'GET',
      url: '/api/v1/payments/bkg-real-1/invoice',
      headers: customerAuthHeader({ userId: 'usr_cust_test_001' }),
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.data.bookingNumber, 'BW-225585-173');
    assert.equal(res.body.data.breakdown.totalAmount, 299);
    assert.equal(res.body.data.breakdown.collectedAmount, 0);
    assert.equal(res.body.data.payment.status, 'pending');
    assert.equal(res.body.data.payment.isPaid, false);
    assert.equal(res.body.data.provider.gstin, undefined);
  });

  it('GET /api/v1/payments/:bookingId/invoice forbids access to another customer', async () => {
    const otherToken = generateTestAccessToken({
      userId: 'usr_other_customer',
      email: 'other@example.com',
      role: 'CUSTOMER',
      name: 'Other Customer',
    });

    const res = await client({
      method: 'GET',
      url: '/api/v1/payments/bkg-real-1/invoice',
      headers: { Authorization: `Bearer ${otherToken}` },
    });

    assert.equal(res.status, 403);
  });

  it('GET & PATCH /api/v1/auth/profile updates name/phone and never modifies role', async () => {
    const getRes = await client({
      method: 'GET',
      url: '/api/v1/auth/profile',
      headers: customerAuthHeader({ userId: 'usr_cust_test_001' }),
    });
    assert.equal(getRes.status, 200);
    assert.equal(getRes.body.data.user.name, 'Aditya');

    const patchRes = await client({
      method: 'PATCH',
      url: '/api/v1/auth/profile',
      headers: customerAuthHeader({ userId: 'usr_cust_test_001' }),
      body: {
        name: 'Aditya Sharma',
        phone: '+919876543211',
        role: 'ADMIN',
      },
    });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.body.data.user.name, 'Aditya Sharma');
    assert.equal(patchRes.body.data.user.role, 'CUSTOMER');
  });

  it('PATCH /api/v1/auth/profile rejects invalid phone number and unauthenticated requests', async () => {
    const unauth = await client({
      method: 'PATCH',
      url: '/api/v1/auth/profile',
      body: { name: 'Aditya' },
    });
    assert.equal(unauth.status, 401);

    const badPhone = await client({
      method: 'PATCH',
      url: '/api/v1/auth/profile',
      headers: customerAuthHeader({ userId: 'usr_cust_test_001' }),
      body: { name: 'Aditya', phone: '12345' },
    });
    assert.equal(badPhone.status, 400);
  });
});
