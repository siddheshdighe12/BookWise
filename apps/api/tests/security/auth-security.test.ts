process.env.NODE_ENV = 'test';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import app from '../../src/index';
import { createTestClient } from '../helpers/test-client';
import {
  generateTestAccessToken,
  generateExpiredAccessToken,
  generateTamperedToken,
  customerAuthHeader,
} from '../helpers/auth-helper';

const client = createTestClient(app);

describe('Authentication & JWT Security Tests', () => {
  describe('Access Token Verification', () => {
    it('should reject requests with completely missing Authorization header', async () => {
      const res = await client({
        method: 'GET',
        url: '/api/v1/auth/me',
      });

      assert.equal(res.status, 401);
      assert.equal(res.body.success, false);
      assert.equal(res.body.error?.code, 'UNAUTHORIZED');
    });

    it('should reject malformed Bearer tokens (garbage string)', async () => {
      const res = await client({
        method: 'GET',
        url: '/api/v1/auth/me',
        headers: {
          Authorization: 'Bearer this.is.garbage.token.format',
        },
      });

      assert.equal(res.status, 401);
      assert.equal(res.body.success, false);
      assert.equal(res.body.error?.code, 'INVALID_TOKEN');
    });

    it('should reject non-Bearer authentication schemes (e.g. Basic)', async () => {
      const res = await client({
        method: 'GET',
        url: '/api/v1/auth/me',
        headers: {
          Authorization: 'Basic dXNlcjpwYXNz',
        },
      });

      assert.equal(res.status, 401);
      assert.equal(res.body.success, false);
      assert.equal(res.body.error?.code, 'UNAUTHORIZED');
    });

    it('should reject access tokens with tampered/invalid signature', async () => {
      const tamperedToken = generateTamperedToken();
      const res = await client({
        method: 'GET',
        url: '/api/v1/auth/me',
        headers: {
          Authorization: `Bearer ${tamperedToken}`,
        },
      });

      assert.equal(res.status, 401);
      assert.equal(res.body.success, false);
      assert.equal(res.body.error?.code, 'INVALID_TOKEN');
    });

    it('should reject expired access tokens', async () => {
      const expiredToken = generateExpiredAccessToken();
      const res = await client({
        method: 'GET',
        url: '/api/v1/auth/me',
        headers: {
          Authorization: `Bearer ${expiredToken}`,
        },
      });

      assert.equal(res.status, 401);
      assert.equal(res.body.success, false);
      assert.equal(res.body.error?.code, 'INVALID_TOKEN');
    });

    it('should accept valid access token passed via Cookie header', async () => {
      const validToken = generateTestAccessToken({ userId: 'test_cookie_user' });
      const res = await client({
        method: 'GET',
        url: '/api/v1/auth/me',
        cookies: {
          accessToken: validToken,
        },
      });

      assert.ok(res.status === 200 || res.status === 404 || res.body.error?.code === 'USER_NOT_FOUND');
      assert.notEqual(res.body.error?.code, 'INVALID_TOKEN');
      assert.notEqual(res.body.error?.code, 'UNAUTHORIZED');
    });
  });

  describe('Refresh Token Security & Rotation Safeguards', () => {
    it('should reject refresh endpoint when no refresh token cookie or body is sent', async () => {
      const res = await client({
        method: 'POST',
        url: '/api/v1/auth/refresh',
        body: {},
      });

      assert.equal(res.status, 401);
      assert.equal(res.body.success, false);
      assert.equal(res.body.error?.code, 'MISSING_TOKEN');
    });

    it('should reject refresh endpoint when refresh token is malformed', async () => {
      const res = await client({
        method: 'POST',
        url: '/api/v1/auth/refresh',
        body: {
          refreshToken: 'malformed_invalid_jwt_refresh_token',
        },
      });

      assert.equal(res.status, 401);
      assert.equal(res.body.success, false);
      assert.equal(res.body.error?.code, 'INVALID_REFRESH_TOKEN');
    });
  });
});
