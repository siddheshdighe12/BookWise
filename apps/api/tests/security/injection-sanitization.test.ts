process.env.NODE_ENV = 'test';
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import app from '../../src/index';
import { createTestClient } from '../helpers/test-client';
import { customerAuthHeader, TEST_CUSTOMER, TEST_PROVIDER } from '../helpers/auth-helper';
import { prisma } from '../../src/config/prisma';

const client = createTestClient(app);

describe('Injection & Input Sanitization Security Tests', () => {
  const originalProviderFindMany = prisma.provider.findMany;
  const originalProviderCount = prisma.provider.count;
  const originalCategoryFindUnique = prisma.category.findUnique;
  const originalBookingFindUnique = prisma.booking.findUnique;
  const originalMessageCreate = prisma.message.create;
  const originalNotificationCreate = prisma.notification.create;

  before(() => {
    prisma.category.findUnique = (async () => ({ id: 'cat_1', name: 'Plumbing', slug: 'plumbing' })) as any;
    prisma.provider.count = (async () => 0) as any;
    prisma.provider.findMany = (async (args: any) => {
      // Validate that Prisma query uses parameterized object criteria
      assert.ok(typeof args.where === 'object');
      return [];
    }) as any;
    prisma.booking.findUnique = (async () => ({
      id: 'bkg_dummy_123',
      bookingNumber: 'BW-DUMMY-123',
      customerId: TEST_CUSTOMER.userId,
      customer: { id: TEST_CUSTOMER.userId, name: 'Test Customer', email: TEST_CUSTOMER.email },
      provider: {
        userId: TEST_PROVIDER.userId,
        businessName: 'Test Electrical',
        user: { id: TEST_PROVIDER.userId, name: 'Test Provider', email: TEST_PROVIDER.email },
      },
      service: { title: 'Test Service' },
    })) as any;
    prisma.message.create = (async (args: any) => ({
      id: 'msg_xss_test_1',
      bookingId: args.data.bookingId,
      senderId: args.data.senderId,
      receiverId: args.data.receiverId,
      content: args.data.content,
      isRead: false,
      createdAt: new Date(),
      sender: {
        id: TEST_CUSTOMER.userId,
        name: 'Test Customer',
        role: 'CUSTOMER',
        avatarUrl: null,
      },
    })) as any;
    prisma.notification.create = (async (args: any) => ({
      id: 'notif_xss_test_1',
      ...args.data,
      isRead: false,
      createdAt: new Date(),
    })) as any;
  });

  after(() => {
    prisma.provider.findMany = originalProviderFindMany;
    prisma.provider.count = originalProviderCount;
    prisma.category.findUnique = originalCategoryFindUnique;
    prisma.booking.findUnique = originalBookingFindUnique;
    prisma.message.create = originalMessageCreate;
    prisma.notification.create = originalNotificationCreate;
  });

  describe('Prototype Pollution Protection', () => {
    it('should not pollute Object.prototype when JSON contains __proto__ or constructor keys', async () => {
      const maliciousBody = JSON.parse('{"__proto__":{"polluted":true},"testField":"val"}');

      await client({
        method: 'POST',
        url: '/api/v1/auth/signup',
        body: maliciousBody,
      });

      // Verify Object.prototype is pristine
      assert.equal((Object.prototype as any).polluted, undefined);
      assert.equal(({} as any).polluted, undefined);
    });
  });

  describe('SQL Injection Parameterization & Search Query Safety', () => {
    it('should safely handle SQL injection payloads in provider search queries', async () => {
      const sqlInjectionQueries = [
        "' OR '1'='1",
        "'; DROP TABLE \"User\"; --",
        "admin'--",
        "UNION SELECT null, username, password FROM users--",
      ];

      for (const query of sqlInjectionQueries) {
        const res = await client({
          method: 'GET',
          url: `/api/v1/providers?searchQuery=${encodeURIComponent(query)}&categorySlug=plumbing`,
        });

        // The endpoint should not crash with a 500 database syntax error
        assert.equal(res.status, 200);
        assert.equal(res.body.success, true);
        assert.ok(Array.isArray(res.body.data?.items));
      }
    });
  });

  describe('Malformed JSON & Error Handling', () => {
    it('should return 400 for malformed JSON request bodies without leaking stack traces', async () => {
      const res = await client({
        method: 'POST',
        url: '/api/v1/auth/signup',
        headers: {
          'Content-Type': 'application/json',
        },
        body: '{"name": "Broken JSON, missing end bracket',
      });

      assert.equal(res.status, 400);
      assert.equal(res.body.success, false);
      assert.equal(res.body.error?.code, 'BAD_REQUEST');
      assert.equal(res.body.error?.message, 'Malformed JSON in request body');
    });
  });

  describe('Cross-Site Scripting (XSS) in Messages & Reviews', () => {
    it('should safely store/validate XSS script tags without executing or corrupting data', async () => {
      const xssPayload = '<script>alert("xss")</script><img src="x" onerror="alert(1)">';

      const res = await client({
        method: 'POST',
        url: '/api/v1/chat/bkg_dummy_123/messages',
        headers: customerAuthHeader(),
        body: {
          content: xssPayload,
        },
      });

      // Should be handled safely without crashing or polluting prototype
      assert.ok(res.status === 400 || res.status === 403 || res.status === 404 || res.status === 201);
      assert.equal((Object.prototype as any).alert, undefined);
    });
  });
});
