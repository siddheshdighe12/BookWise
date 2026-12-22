process.env.NODE_ENV = 'test';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import app from '../../src/index';
import { createTestClient } from '../helpers/test-client';
import {
  customerAuthHeader,
  providerAuthHeader,
  adminAuthHeader,
} from '../helpers/auth-helper';

const client = createTestClient(app);

describe('Role-Based Access Control (RBAC) Security Tests', () => {
  describe('Admin-Only Routes Protected Against Customer Access', () => {
    const adminEndpoints = [
      { method: 'GET', url: '/api/v1/admin/stats' },
      { method: 'GET', url: '/api/v1/admin/analytics' },
      { method: 'GET', url: '/api/v1/admin/providers' },
      { method: 'GET', url: '/api/v1/admin/customers' },
      { method: 'GET', url: '/api/v1/admin/bookings' },
      { method: 'GET', url: '/api/v1/admin/reviews' },
      { method: 'GET', url: '/api/v1/admin/reviews/flagged' },
      { method: 'GET', url: '/api/v1/admin/audit-logs' },
      { method: 'POST', url: '/api/v1/reminders/trigger' },
      { method: 'GET', url: '/api/v1/reminders/upcoming' },
      { method: 'GET', url: '/api/v1/notifications/email-preview' },
    ];

    for (const ep of adminEndpoints) {
      it(`should return 403 FORBIDDEN when customer accesses ${ep.method} ${ep.url}`, async () => {
        const res = await client({
          method: ep.method,
          url: ep.url,
          headers: customerAuthHeader(),
        });

        assert.equal(res.status, 403, `Expected 403 on ${ep.url}, got ${res.status}`);
        assert.equal(res.body.success, false);
        assert.equal(res.body.error?.code, 'FORBIDDEN');
      });

      it(`should return 401 UNAUTHORIZED when unauthenticated request accesses ${ep.method} ${ep.url}`, async () => {
        const res = await client({
          method: ep.method,
          url: ep.url,
        });

        assert.equal(res.status, 401, `Expected 401 on unauthenticated ${ep.url}, got ${res.status}`);
        assert.equal(res.body.success, false);
        assert.equal(res.body.error?.code, 'UNAUTHORIZED');
      });
    }
  });

  describe('Admin-Only Routes Protected Against Provider Access', () => {
    const adminEndpoints = [
      { method: 'GET', url: '/api/v1/admin/stats' },
      { method: 'GET', url: '/api/v1/admin/analytics' },
      { method: 'POST', url: '/api/v1/reminders/trigger' },
      { method: 'GET', url: '/api/v1/reminders/upcoming' },
      { method: 'GET', url: '/api/v1/notifications/email-preview' },
    ];

    for (const ep of adminEndpoints) {
      it(`should return 403 FORBIDDEN when provider accesses ${ep.method} ${ep.url}`, async () => {
        const res = await client({
          method: ep.method,
          url: ep.url,
          headers: providerAuthHeader(),
        });

        assert.equal(res.status, 403, `Expected 403 on ${ep.url}, got ${res.status}`);
        assert.equal(res.body.success, false);
        assert.equal(res.body.error?.code, 'FORBIDDEN');
      });
    }
  });

  describe('Admin Access Allowed for Admin-Only Routes', () => {
    it('should allow admin user to pass RBAC gates on /api/v1/admin/stats', async () => {
      const res = await client({
        method: 'GET',
        url: '/api/v1/admin/stats',
        headers: adminAuthHeader(),
      });

      // RBAC must allow access: status must NOT be 401 Unauthorized or 403 Forbidden
      assert.notEqual(res.status, 401, 'Admin should not receive 401');
      assert.notEqual(res.status, 403, 'Admin should not receive 403');
      assert.notEqual(res.body.error?.code, 'FORBIDDEN');
      assert.notEqual(res.body.error?.code, 'UNAUTHORIZED');
    });

    it('should allow admin user to access /api/v1/notifications/email-preview', async () => {
      const res = await client({
        method: 'GET',
        url: '/api/v1/notifications/email-preview',
        headers: adminAuthHeader(),
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.ok(Array.isArray(res.body.data));
    });
  });
});
