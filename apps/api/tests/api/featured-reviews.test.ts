process.env.NODE_ENV = 'test';
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import app from '../../src/index';
import { createTestClient } from '../helpers/test-client';
import { prisma } from '../../src/config/prisma';

const client = createTestClient(app);

describe('Featured Public Customer Reviews API (GET /api/v1/reviews/featured)', () => {
  const originalReviewFindMany = prisma.review.findMany;
  let capturedArgs: any = null;
  let mockRows: any[] = [];

  beforeEach(() => {
    capturedArgs = null;
    mockRows = [
      {
        id: 'rev_eligible_1',
        bookingId: 'bkg_1',
        customerId: 'cust_1',
        providerId: 'prov_1',
        rating: 5,
        comment: 'Prompt electrical repair with clear pricing.',
        isFlagged: false,
        createdAt: new Date('2026-12-19T08:00:00.000Z'),
        customer: {
          id: 'cust_1',
          name: 'Aditya',
        },
        provider: {
          id: 'prov_1',
          businessName: 'Shree Ganesh Electrical Works',
          city: 'Mumbai',
          isVerified: true,
        },
        booking: {
          id: 'bkg_1',
          customerId: 'cust_1',
          status: 'completed',
          service: { title: 'vani electrical service' },
        },
      },
      {
        id: 'rev_confirmed_not_completed',
        bookingId: 'bkg_2',
        customerId: 'cust_2',
        providerId: 'prov_1',
        rating: 5,
        comment: 'Confirmed but not completed visit.',
        isFlagged: false,
        createdAt: new Date('2026-12-19T07:00:00.000Z'),
        customer: { id: 'cust_2', name: 'Ritesh' },
        provider: {
          id: 'prov_1',
          businessName: 'Shree Ganesh Electrical Works',
          city: 'Mumbai',
          isVerified: true,
        },
        booking: {
          id: 'bkg_2',
          customerId: 'cust_2',
          status: 'confirmed',
          service: { title: 'vani electrical service' },
        },
      },
      {
        id: 'rev_flagged',
        bookingId: 'bkg_3',
        customerId: 'cust_3',
        providerId: 'prov_1',
        rating: 1,
        comment: 'Flagged spam',
        isFlagged: true,
        createdAt: new Date('2026-12-19T06:00:00.000Z'),
        customer: { id: 'cust_3', name: 'Spam' },
        provider: {
          id: 'prov_1',
          businessName: 'Shree Ganesh Electrical Works',
          city: 'Mumbai',
          isVerified: true,
        },
        booking: {
          id: 'bkg_3',
          customerId: 'cust_3',
          status: 'completed',
          service: { title: 'vani electrical service' },
        },
      },
    ];

    prisma.review.findMany = (async (args: any) => {
      capturedArgs = args;
      return mockRows.filter(
        (r) =>
          (!args?.where?.isFlagged || r.isFlagged === args.where.isFlagged) &&
          r.isFlagged === false &&
          r.booking?.status === 'completed' &&
          r.provider?.isVerified === true
      );
    }) as any;
  });

  afterEach(() => {
    prisma.review.findMany = originalReviewFindMany;
  });

  it('enforces completed booking status, isFlagged=false, verified provider, and privacy rules', async () => {
    const res = await client({
      method: 'GET',
      url: '/api/v1/reviews/featured?limit=6',
    });

    assert.equal(res.status, 200);
    assert.equal(capturedArgs.where.isFlagged, false);
    assert.equal(capturedArgs.where.booking.status, 'completed');
    assert.equal(capturedArgs.where.provider.isVerified, true);

    assert.equal(res.body.data.reviews.length, 1);
    const rev = res.body.data.reviews[0];
    assert.equal(rev.id, 'rev_eligible_1');
    assert.equal(rev.customerName, 'Aditya');
    assert.equal(rev.providerBusinessName, 'Shree Ganesh Electrical Works');
    assert.equal(rev.serviceTitle, 'vani electrical service');
    assert.equal(rev.rating, 5);
    assert.equal(rev.isVerifiedVisit, true);
    assert.equal(rev.customerEmail, undefined);
    assert.equal(rev.customerPhone, undefined);
  });

  it('returns empty list when no eligible completed-booking reviews exist', async () => {
    mockRows = [];
    const res = await client({
      method: 'GET',
      url: '/api/v1/reviews/featured',
    });

    assert.equal(res.status, 200);
    assert.deepEqual(res.body.data.reviews, []);
    assert.equal(res.body.data.total, 0);
  });

  it('returns 503 DATABASE_UNAVAILABLE on Prisma connection failure', async () => {
    prisma.review.findMany = (async () => {
      const err: any = new Error("Can't reach database server");
      err.code = 'P1001';
      throw err;
    }) as any;

    const res = await client({
      method: 'GET',
      url: '/api/v1/reviews/featured',
    });

    assert.equal(res.status, 503);
    assert.equal(res.body.error?.code, 'DATABASE_UNAVAILABLE');
  });
});
