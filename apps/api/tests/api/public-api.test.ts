process.env.NODE_ENV = 'test';
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import app from '../../src/index';
import { createTestClient } from '../helpers/test-client';
import { prisma } from '../../src/config/prisma';

const client = createTestClient(app);

describe('Public & Documentation API Routes', () => {
  const originalCategoryFindMany = prisma.category.findMany;

  before(() => {
    prisma.category.findMany = (async () => [
      { id: 'cat_1', name: 'Plumbing', slug: 'plumbing', icon: 'wrench', description: 'Plumbing services' },
      { id: 'cat_2', name: 'Electrical', slug: 'electrical', icon: 'zap', description: 'Electrical services' },
    ]) as any;
  });

  after(() => {
    prisma.category.findMany = originalCategoryFindMany;
  });

  describe('GET /api/health', () => {
    it('should return 200 OK with system status, timestamp and uptime', async () => {
      const res = await client({
        method: 'GET',
        url: '/api/health',
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data?.status, 'ok');
      assert.equal(res.body.data?.service, 'bookwise-api');
      assert.ok(typeof res.body.data?.uptime === 'number');
      assert.ok(res.body.data?.timestamp);
    });
  });

  describe('GET /api/docs', () => {
    it('should return 200 OK with API documentation summary and endpoints catalog', async () => {
      const res = await client({
        method: 'GET',
        url: '/api/docs',
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data?.title, 'Bookwise REST API Specification');
      assert.ok(res.body.data?.endpoints?.auth);
      assert.ok(res.body.data?.endpoints?.providers);
    });
  });

  describe('GET /api/v1/categories', () => {
    it('should return 200 OK with public service categories list', async () => {
      const res = await client({
        method: 'GET',
        url: '/api/v1/categories',
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.ok(Array.isArray(res.body.data));
      assert.equal(res.body.data.length, 2);
      assert.equal(res.body.data[0].slug, 'plumbing');
    });
  });

  describe('Security Headers & Unknown Route Handling', () => {
    it('should set Helmet security headers on responses', async () => {
      const res = await client({
        method: 'GET',
        url: '/api/health',
      });

      assert.equal(res.headers['x-content-type-options'], 'nosniff');
      assert.equal(res.headers['x-dns-prefetch-control'], 'off');
    });

    it('should return 404 for unmapped API endpoints', async () => {
      const res = await client({
        method: 'GET',
        url: '/api/v1/non-existent-endpoint-xyz',
      });

      assert.equal(res.status, 404);
    });
  });
});
