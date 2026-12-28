process.env.NODE_ENV = 'test';
import { describe, it, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import app from '../../src/index';
import { createTestClient } from '../helpers/test-client';
import { prisma } from '../../src/config/prisma';
import { env } from '../../src/config/env';
import { AuthController } from '../../src/modules/auth/auth.controller';
import { customerAuthHeader, TEST_CUSTOMER } from '../helpers/auth-helper';

const client = createTestClient(app);

describe('Authentication API Routes (/api/v1/auth)', () => {
  const originalUserFindUnique = prisma.user.findUnique;
  const originalUserCreate = prisma.user.create;
  const originalRefreshTokenCreate = prisma.refreshToken.create;
  const originalRefreshTokenFindUnique = prisma.refreshToken.findUnique;
  const originalRefreshTokenUpdateMany = prisma.refreshToken.updateMany;
  const originalTransaction = prisma.$transaction;
  const originalNodeEnv = process.env.NODE_ENV;

  const mockExistingUser = {
    id: TEST_CUSTOMER.userId,
    email: TEST_CUSTOMER.email,
    name: 'Test Customer',
    role: 'CUSTOMER',
    phone: '+919876543210',
    avatarUrl: null,
    passwordHash: '',
    provider: null,
    createdAt: new Date(),
  };

  before(async () => {
    mockExistingUser.passwordHash = await bcrypt.hash('CorrectPassword123', 10);

    prisma.user.findUnique = (async (args: any) => {
      if (args.where?.email === TEST_CUSTOMER.email || args.where?.id === TEST_CUSTOMER.userId) {
        return mockExistingUser;
      }
      return null;
    }) as any;

    prisma.user.create = (async (args: any) => {
      return {
        id: 'usr_new_created_123',
        email: args.data.email,
        name: args.data.name,
        role: args.data.role,
        phone: args.data.phone,
        avatarUrl: null,
        createdAt: new Date(),
      };
    }) as any;

    prisma.refreshToken.create = (async () => ({})) as any;
    prisma.refreshToken.findUnique = (async () => null) as any;
    prisma.refreshToken.updateMany = (async () => ({ count: 1 })) as any;
    prisma.$transaction = (async (fn: any) => fn(prisma)) as any;
  });

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
  });

  after(() => {
    process.env.NODE_ENV = originalNodeEnv;
    prisma.user.findUnique = originalUserFindUnique;
    prisma.user.create = originalUserCreate;
    prisma.refreshToken.create = originalRefreshTokenCreate;
    prisma.refreshToken.findUnique = originalRefreshTokenFindUnique;
    prisma.refreshToken.updateMany = originalRefreshTokenUpdateMany;
    prisma.$transaction = originalTransaction;
  });

  describe('POST /api/v1/auth/signup', () => {
    it('should return 422 VALIDATION_ERROR when required fields are missing or invalid', async () => {
      const res = await client({
        method: 'POST',
        url: '/api/v1/auth/signup',
        body: {
          email: 'invalid-email',
          password: '123',
          name: '',
        },
      });

      assert.equal(res.status, 422);
      assert.equal(res.body.success, false);
      assert.equal(res.body.error?.code, 'VALIDATION_ERROR');
      assert.ok(Array.isArray(res.body.error?.details));
    });

    it('should return 409 EMAIL_EXISTS when email is already registered', async () => {
      const res = await client({
        method: 'POST',
        url: '/api/v1/auth/signup',
        body: {
          email: TEST_CUSTOMER.email, // already exists
          password: 'SecurePassword123',
          name: 'Existing User',
          phone: '+919876543210',
        },
      });

      assert.equal(res.status, 409);
      assert.equal(res.body.success, false);
      assert.equal(res.body.error?.code, 'EMAIL_EXISTS');
    });

    it('should successfully register a new user and return tokens and sanitized user', async () => {
      const res = await client({
        method: 'POST',
        url: '/api/v1/auth/signup',
        body: {
          email: 'brand.new.user@bookwise.in',
          password: 'StrongPassword123',
          name: 'Brand New User',
          phone: '+919876543210',
        },
      });

      assert.ok(res.status === 200 || res.status === 201);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data?.user?.email, 'brand.new.user@bookwise.in');
      assert.equal(res.body.data?.user?.role, 'CUSTOMER');
      // Password hash must NEVER be returned in response
      assert.equal(res.body.data?.user?.passwordHash, undefined);
      assert.ok(res.body.data?.accessToken);
    });
  });

  describe('POST /api/v1/auth/login', () => {
    it('should return 401 INVALID_CREDENTIALS when password does not match', async () => {
      const res = await client({
        method: 'POST',
        url: '/api/v1/auth/login',
        body: {
          email: TEST_CUSTOMER.email,
          password: 'WrongPassword999',
        },
      });

      assert.equal(res.status, 401);
      assert.equal(res.body.success, false);
      assert.equal(res.body.error?.code, 'INVALID_CREDENTIALS');
    });

    it('should return 401 INVALID_CREDENTIALS when user does not exist', async () => {
      const res = await client({
        method: 'POST',
        url: '/api/v1/auth/login',
        body: {
          email: 'nonexistent@bookwise.in',
          password: 'AnyPassword123',
        },
      });

      assert.equal(res.status, 401);
      assert.equal(res.body.success, false);
      assert.equal(res.body.error?.code, 'INVALID_CREDENTIALS');
    });

    it('should return 200 with tokens and user on successful login', async () => {
      const res = await client({
        method: 'POST',
        url: '/api/v1/auth/login',
        body: {
          email: TEST_CUSTOMER.email,
          password: 'CorrectPassword123',
        },
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.ok(res.body.data?.accessToken);
      assert.equal(res.body.data?.user?.id, TEST_CUSTOMER.userId);
      assert.equal(res.body.data?.user?.passwordHash, undefined);
    });
  });

  describe('POST /api/v1/auth/logout', () => {
    it('should return 200 and clear cookies on logout', async () => {
      const res = await client({
        method: 'POST',
        url: '/api/v1/auth/logout',
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
    });
  });

  describe('GET /api/v1/auth/me', () => {
    it('should return current authenticated user profile', async () => {
      const res = await client({
        method: 'GET',
        url: '/api/v1/auth/me',
        headers: customerAuthHeader(),
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data?.user?.userId, TEST_CUSTOMER.userId);
      assert.equal(res.body.data?.user?.email, TEST_CUSTOMER.email);
    });
  });

  describe('Cross-Site Cookie Configuration, Refresh Rotation & CSRF Protection', () => {
    it('1. configures production cookies with SameSite=None, Secure=true, HttpOnly=true, Path=/', () => {
      const opts = AuthController.cookieOptions('production');
      assert.equal(opts.httpOnly, true);
      assert.equal(opts.secure, true);
      assert.equal(opts.sameSite, 'none');
      assert.equal(opts.path, '/');
    });

    it('2. preserves safe development cookie options (SameSite=Lax, Secure=false, HttpOnly=true)', () => {
      const opts = AuthController.cookieOptions('development');
      assert.equal(opts.httpOnly, true);
      assert.equal(opts.secure, false);
      assert.equal(opts.sameSite, 'lax');
      assert.equal(opts.path, '/');
    });

    it('3. rotates refresh token on credentialed request and emits SameSite=None; Secure cookies in production', async () => {
      process.env.NODE_ENV = 'production';
      const rawRefresh = jwt.sign({ userId: TEST_CUSTOMER.userId }, env.JWT_REFRESH_SECRET, {
        expiresIn: '7d',
      });
      const tokenHash = crypto.createHash('sha256').update(rawRefresh).digest('hex');

      const prevFindUnique = prisma.refreshToken.findUnique;
      const prevUpdateMany = prisma.refreshToken.updateMany;
      prisma.refreshToken.findUnique = (async (args: any) =>
        args?.where?.tokenHash === tokenHash
          ? {
              id: 'tok_active_1',
              userId: TEST_CUSTOMER.userId,
              tokenHash,
              isRevoked: false,
              expiresAt: new Date(Date.now() + 86400_000),
            }
          : null) as any;
      prisma.refreshToken.updateMany = (async () => ({ count: 1 })) as any;

      try {
        const res = await client({
          method: 'POST',
          url: '/api/v1/auth/refresh',
          headers: { origin: 'http://localhost:3000' },
          cookies: { refreshToken: rawRefresh },
        });

        assert.equal(res.status, 200);
        assert.equal(res.body.success, true);
        assert.ok(res.body.data?.accessToken);

        const setCookies = (res.headers['set-cookie'] || []) as string[];
        assert.ok(setCookies.length >= 2);
        const refreshCookie = setCookies.find((c) => c.startsWith('refreshToken='));
        assert.ok(refreshCookie);
        assert.ok(refreshCookie.includes('HttpOnly'));
        assert.ok(refreshCookie.includes('Secure'));
        assert.ok(refreshCookie.includes('SameSite=None'));
        assert.ok(refreshCookie.includes('Path=/'));
      } finally {
        prisma.refreshToken.findUnique = prevFindUnique;
        prisma.refreshToken.updateMany = prevUpdateMany;
      }
    });

    it('rejects cross-site refresh from untrusted Origin with 403 CSRF_ORIGIN_REJECTED', async () => {
      process.env.NODE_ENV = 'production';
      const res = await client({
        method: 'POST',
        url: '/api/v1/auth/refresh',
        headers: { origin: 'https://evil-attacker.example' },
        cookies: { refreshToken: 'any' },
      });

      assert.equal(res.status, 403);
      assert.equal(res.body.error?.code, 'CSRF_ORIGIN_REJECTED');
    });

    it('4. returns 401 MISSING_TOKEN when refresh token is missing', async () => {
      const res = await client({
        method: 'POST',
        url: '/api/v1/auth/refresh',
        headers: { origin: 'http://localhost:3000' },
      });

      assert.equal(res.status, 401);
      assert.equal(res.body.error?.code, 'MISSING_TOKEN');
    });

    it('5. rejects expired refresh token and clears cookies', async () => {
      const rawExpired = jwt.sign({ userId: TEST_CUSTOMER.userId }, env.JWT_REFRESH_SECRET, {
        expiresIn: -10,
      });

      const res = await client({
        method: 'POST',
        url: '/api/v1/auth/refresh',
        cookies: { refreshToken: rawExpired },
      });

      assert.equal(res.status, 401);
      assert.equal(res.body.error?.code, 'INVALID_REFRESH_TOKEN');
      const setCookies = (res.headers['set-cookie'] || []) as string[];
      assert.ok(setCookies.some((c) => c.startsWith('refreshToken=;')));
    });

    it('6. detects reused revoked refresh token, revokes all sessions, and clears cookies', async () => {
      const rawRefresh = jwt.sign({ userId: TEST_CUSTOMER.userId }, env.JWT_REFRESH_SECRET, {
        expiresIn: '7d',
      });
      const tokenHash = crypto.createHash('sha256').update(rawRefresh).digest('hex');

      let sessionsRevoked = false;
      const prevFindUnique = prisma.refreshToken.findUnique;
      const prevUpdateMany = prisma.refreshToken.updateMany;
      prisma.refreshToken.findUnique = (async () => ({
        id: 'tok_reused_1',
        userId: TEST_CUSTOMER.userId,
        tokenHash,
        isRevoked: true,
        expiresAt: new Date(Date.now() + 86400_000),
      })) as any;
      prisma.refreshToken.updateMany = (async (args: any) => {
        if (args?.where?.userId === TEST_CUSTOMER.userId && args?.data?.isRevoked === true) {
          sessionsRevoked = true;
        }
        return { count: 2 };
      }) as any;

      try {
        const res = await client({
          method: 'POST',
          url: '/api/v1/auth/refresh',
          cookies: { refreshToken: rawRefresh },
        });

        assert.equal(res.status, 401);
        assert.equal(res.body.error?.code, 'REVOKED_TOKEN');
        assert.equal(sessionsRevoked, true);
      } finally {
        prisma.refreshToken.findUnique = prevFindUnique;
        prisma.refreshToken.updateMany = prevUpdateMany;
      }
    });

    it('7. clears accessToken and refreshToken cookies on logout with production SameSite=None; Secure attributes', async () => {
      process.env.NODE_ENV = 'production';
      const res = await client({
        method: 'POST',
        url: '/api/v1/auth/logout',
        headers: { origin: 'http://localhost:3000' },
        cookies: { refreshToken: 'some_token' },
      });

      assert.equal(res.status, 200);
      const setCookies = (res.headers['set-cookie'] || []) as string[];
      const accessCleared = setCookies.find((c) => c.startsWith('accessToken=;'));
      const refreshCleared = setCookies.find((c) => c.startsWith('refreshToken=;'));
      assert.ok(accessCleared && accessCleared.includes('SameSite=None') && accessCleared.includes('Secure'));
      assert.ok(refreshCleared && refreshCleared.includes('SameSite=None') && refreshCleared.includes('Secure'));
    });
  });
});
