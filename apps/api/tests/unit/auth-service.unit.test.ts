import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { env } from '../../src/config/env';
import { AppError } from '../../src/middlewares/errorHandler';
import { UserRole } from '@bookwise/shared';

describe('Auth Service & Cryptographic Utilities Unit Tests', () => {
  describe('Password Hashing & Verification (bcryptjs)', () => {
    it('should securely hash passwords and verify matching passwords', async () => {
      const plainPassword = 'SuperSecurePassword123!';
      const saltRounds = 10;
      const hash = await bcrypt.hash(plainPassword, saltRounds);

      assert.notEqual(hash, plainPassword);
      assert.ok(hash.startsWith('$2'));

      const isMatch = await bcrypt.compare(plainPassword, hash);
      assert.equal(isMatch, true);
    });

    it('should reject incorrect password comparison', async () => {
      const plainPassword = 'CorrectPassword123';
      const hash = await bcrypt.hash(plainPassword, 10);

      const isMatch = await bcrypt.compare('WrongPassword456', hash);
      assert.equal(isMatch, false);
    });
  });

  describe('Token Generation & Expiration Math', () => {
    it('should generate valid access tokens with 15-minute expiration', () => {
      const payload = {
        userId: 'usr_test_123456789',
        email: 'test@bookwise.in',
        role: UserRole.CUSTOMER,
      };

      const token = jwt.sign(payload, env.JWT_ACCESS_SECRET, { expiresIn: '15m' });
      const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as any;

      assert.equal(decoded.userId, payload.userId);
      assert.equal(decoded.email, payload.email);
      assert.equal(decoded.role, payload.role);

      // Verify expiration window is approx 15m (900s)
      const lifetimeSeconds = decoded.exp - decoded.iat;
      assert.equal(lifetimeSeconds, 900);
    });

    it('should generate valid refresh tokens with 7-day expiration', () => {
      const userId = 'usr_test_987654321';
      const token = jwt.sign({ userId }, env.JWT_REFRESH_SECRET, { expiresIn: '7d' });
      const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET) as any;

      assert.equal(decoded.userId, userId);
      const lifetimeSeconds = decoded.exp - decoded.iat;
      assert.equal(lifetimeSeconds, 7 * 24 * 60 * 60);
    });

    it('should reject access tokens signed with wrong secret', () => {
      const token = jwt.sign({ userId: '123' }, 'attacker-secret');
      assert.throws(() => {
        jwt.verify(token, env.JWT_ACCESS_SECRET);
      }, /invalid signature/);
    });
  });

  describe('Deterministic SHA-256 Hash for Refresh Tokens', () => {
    it('should compute consistent SHA-256 hex digest for tokens', () => {
      const rawToken = 'sample_refresh_token_string_abc123';
      const hash1 = crypto.createHash('sha256').update(rawToken).digest('hex');
      const hash2 = crypto.createHash('sha256').update(rawToken).digest('hex');

      assert.equal(hash1, hash2);
      assert.equal(hash1.length, 64); // SHA-256 hex is exactly 64 characters
    });

    it('should produce different hashes for different tokens', () => {
      const hashA = crypto.createHash('sha256').update('token_A').digest('hex');
      const hashB = crypto.createHash('sha256').update('token_B').digest('hex');

      assert.notEqual(hashA, hashB);
    });
  });

  describe('AppError Construction & Status Formatting', () => {
    it('should format AppError with status code, code, and optional details', () => {
      const err = new AppError('Resource already exists', 409, 'CONFLICT', { field: 'email' });
      assert.equal(err.message, 'Resource already exists');
      assert.equal(err.statusCode, 409);
      assert.equal(err.code, 'CONFLICT');
      assert.deepEqual(err.details, { field: 'email' });
      assert.ok(err instanceof Error);
    });
  });
});
