process.env.NODE_ENV = 'test';
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import app from '../../src/index';
import { createTestClient } from '../helpers/test-client';
import { prisma } from '../../src/config/prisma';
import { customerAuthHeader, providerAuthHeader, TEST_CUSTOMER, TEST_PROVIDER } from '../helpers/auth-helper';

const client = createTestClient(app);

describe('Reviews & Anti-Fraud Moderation API Routes (/api/v1/reviews)', () => {
  const originalBookingFindUnique = prisma.booking.findUnique;
  const originalReviewCreate = prisma.review.create;
  const originalReviewFindMany = prisma.review.findMany;
  const originalReviewCount = prisma.review.count;
  const originalReviewGroupBy = prisma.review.groupBy;
  const originalReviewFindUnique = prisma.review.findUnique;
  const originalReviewUpdate = prisma.review.update;
  const originalReviewFlagCreate = prisma.reviewFlag.create;
  const originalProviderUpdate = prisma.provider.update;

  const mockBookingId = 'bkg_rev_test_001';
  const mockBooking: any = {
    id: mockBookingId,
    bookingNumber: 'BW-777777-111',
    customerId: TEST_CUSTOMER.userId,
    providerId: 'prov_rev_test_001',
    serviceId: 'srv_rev_test_001',
    status: 'completed',
    customerAddress: 'Dadar, Mumbai',
    provider: {
      id: 'prov_rev_test_001',
      userId: TEST_PROVIDER.userId,
      user: {
        id: TEST_PROVIDER.userId,
        name: 'Provider Tester',
        email: TEST_PROVIDER.email,
      },
    },
    customer: {
      id: TEST_CUSTOMER.userId,
      name: 'Customer Reviewer',
    },
    service: {
      title: 'Water Purifier Service',
    },
    review: null,
  };

  const mockReview: any = {
    id: 'rev_test_12345',
    bookingId: mockBookingId,
    customerId: TEST_CUSTOMER.userId,
    providerId: 'prov_rev_test_001',
    rating: 5,
    comment: 'Exceptional service! Technician arrived right on time and fixed the leak.',
    photos: [],
    isFlagged: false,
    providerReply: null,
    createdAt: new Date(),
    customer: {
      id: TEST_CUSTOMER.userId,
      name: 'Customer Reviewer',
      avatarUrl: null,
    },
    booking: {
      bookingNumber: 'BW-777777-111',
      service: {
        title: 'Water Purifier Service',
      },
    },
    service: {
      title: 'Water Purifier Service',
    },
    provider: {
      id: 'prov_rev_test_001',
      userId: TEST_PROVIDER.userId,
    },
  };

  before(() => {
    prisma.booking.findUnique = (async (args: any) => {
      if (args.where?.id === mockBookingId) {
        return mockBooking;
      }
      return null;
    }) as any;

    prisma.review.create = (async (args: any) => ({
      ...mockReview,
      ...args.data,
      id: 'rev_created_999',
    })) as any;

    prisma.review.findMany = (async () => [mockReview]) as any;
    prisma.review.count = (async () => 1) as any;
    prisma.review.groupBy = (async () => []) as any;

    prisma.review.findUnique = (async (args: any) => {
      if (args.where?.id === mockReview.id) {
        return mockReview;
      }
      return null;
    }) as any;

    prisma.review.update = (async (args: any) => ({
      ...mockReview,
      ...args.data,
    })) as any;

    prisma.reviewFlag.create = (async (args: any) => ({
      id: 'flag_test_123',
      ...args.data,
    })) as any;

    prisma.provider.update = (async () => ({})) as any;
  });

  after(() => {
    prisma.booking.findUnique = originalBookingFindUnique;
    prisma.review.create = originalReviewCreate;
    prisma.review.findMany = originalReviewFindMany;
    prisma.review.count = originalReviewCount;
    prisma.review.groupBy = originalReviewGroupBy;
    prisma.review.findUnique = originalReviewFindUnique;
    prisma.review.update = originalReviewUpdate;
    prisma.reviewFlag.create = originalReviewFlagCreate;
    prisma.provider.update = originalProviderUpdate;
  });

  describe('POST /api/v1/reviews (Customer Submission)', () => {
    it('should submit a valid 5-star review for completed appointment', async () => {
      const res = await client({
        method: 'POST',
        url: '/api/v1/reviews',
        headers: customerAuthHeader(),
        body: {
          bookingId: mockBookingId,
          rating: 5,
          comment: 'Great craftsmanship and very polite technician.',
        },
      });

      assert.equal(res.status, 201);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data?.rating, 5);
    });

    it('should reject invalid ratings below 1 or above 5', async () => {
      const res = await client({
        method: 'POST',
        url: '/api/v1/reviews',
        headers: customerAuthHeader(),
        body: {
          bookingId: mockBookingId,
          rating: 6,
          comment: 'Way beyond five stars!',
        },
      });

      assert.ok(res.status === 400 || res.status === 422);
      assert.equal(res.body.success, false);
    });

    it('should prohibit self-reviews by the service provider (anti-fraud)', async () => {
      // Simulate booking where customer is the provider user
      const selfReviewBooking = {
        ...mockBooking,
        id: 'bkg_self_review',
        customerId: TEST_PROVIDER.userId,
      };

      prisma.booking.findUnique = (async (args: any) => {
        if (args.where?.id === 'bkg_self_review') {
          return selfReviewBooking;
        }
        return mockBooking;
      }) as any;

      const res = await client({
        method: 'POST',
        url: '/api/v1/reviews',
        headers: providerAuthHeader(),
        body: {
          bookingId: 'bkg_self_review',
          rating: 5,
          comment: 'I am the best provider in Mumbai!',
        },
      });

      assert.equal(res.status, 403);
      assert.equal(res.body.success, false);
      assert.ok(res.body.error?.message?.toLowerCase().includes('prohibited'));
    });
  });

  describe('GET /api/v1/reviews/provider/:providerId', () => {
    it('should return public paginated reviews list and rating summary', async () => {
      const res = await client({
        method: 'GET',
        url: '/api/v1/reviews/provider/prov_rev_test_001',
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.ok(Array.isArray(res.body.data?.reviews));
    });
  });

  describe('POST /api/v1/reviews/:id/reply', () => {
    it('should allow provider to post an official reply to a customer review', async () => {
      const res = await client({
        method: 'POST',
        url: `/api/v1/reviews/${mockReview.id}/reply`,
        headers: providerAuthHeader(),
        body: {
          reply: 'Thank you for your generous feedback! Glad we could help.',
        },
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
    });
  });

  describe('POST /api/v1/reviews/:id/flag', () => {
    it('should allow users to report a review for administrative moderation', async () => {
      const res = await client({
        method: 'POST',
        url: `/api/v1/reviews/${mockReview.id}/flag`,
        headers: customerAuthHeader(),
        body: {
          reason: 'spam',
          details: 'Contains advertising link or scam content',
        },
      });

      assert.equal(res.status, 201);
      assert.equal(res.body.success, true);
    });
  });
});
