process.env.NODE_ENV = 'test';
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import app from '../../src/index';
import { createTestClient } from '../helpers/test-client';
import { prisma } from '../../src/config/prisma';
import { customerAuthHeader, TEST_CUSTOMER } from '../helpers/auth-helper';

const client = createTestClient(app);

describe('Authentication API Routes (/api/v1/auth)', () => {
  const originalUserFindUnique = prisma.user.findUnique;
  const originalUserCreate = prisma.user.create;
  const originalRefreshTokenCreate = prisma.refreshToken.create;
  const originalRefreshTokenUpdateMany = prisma.refreshToken.updateMany;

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
    prisma.refreshToken.updateMany = (async () => ({ count: 1 })) as any;
  });

  after(() => {
    prisma.user.findUnique = originalUserFindUnique;
    prisma.user.create = originalUserCreate;
    prisma.refreshToken.create = originalRefreshTokenCreate;
    prisma.refreshToken.updateMany = originalRefreshTokenUpdateMany;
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
});
