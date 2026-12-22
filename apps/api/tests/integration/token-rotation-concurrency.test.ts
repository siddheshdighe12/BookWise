process.env.NODE_ENV = 'test';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { AuthService } from '../../src/modules/auth/auth.service';
import { prisma } from '../../src/config/prisma';
import { env } from '../../src/config/env';
import { AppError } from '../../src/middlewares/errorHandler';

describe('Token Rotation & Concurrency Safeguards', () => {
  it('should detect token reuse and revoke all sessions when an already-revoked refresh token is presented', async () => {
    const testUserId = 'usr_reuse_test_123';
    const testUser = {
      id: testUserId,
      email: 'user.reuse@bookwise.in',
      role: 'CUSTOMER',
    };

    // Generate valid refresh token
    const rawRefreshToken = jwt.sign({ userId: testUserId }, env.JWT_REFRESH_SECRET, { expiresIn: '7d' });
    const tokenHash = crypto.createHash('sha256').update(rawRefreshToken).digest('hex');

    // Simulate database state: token is already marked as revoked (replayed token attack)
    let allUserTokensRevoked = false;

    const originalTransaction = prisma.$transaction;
    prisma.$transaction = (async (callback: any) => {
      const mockTx = {
        user: {
          findUnique: async () => testUser,
        },
        refreshToken: {
          findUnique: async (args: any) => {
            if (args.where?.tokenHash === tokenHash) {
              return {
                id: 'tok_replayed_001',
                userId: testUserId,
                tokenHash,
                isRevoked: true, // Already revoked!
                expiresAt: new Date(Date.now() + 86400000),
              };
            }
            return null;
          },
          updateMany: async (args: any) => {
            if (args.where?.userId === testUserId && args.data?.isRevoked === true) {
              allUserTokensRevoked = true;
              return { count: 3 };
            }
            return { count: 0 };
          },
        },
      };

      return callback(mockTx);
    }) as any;

    try {
      await assert.rejects(
        async () => {
          await AuthService.rotateRefreshToken(rawRefreshToken);
        },
        (err: any) => {
          assert.ok(err instanceof AppError);
          assert.equal(err.code, 'REVOKED_TOKEN');
          assert.equal(err.statusCode, 401);
          assert.ok(err.message.includes('reuse detected'));
          return true;
        }
      );

      // Verify that all refresh sessions were revoked
      assert.equal(allUserTokensRevoked, true);
    } finally {
      prisma.$transaction = originalTransaction;
    }
  });

  it('should detect concurrent race condition when two requests attempt to claim the same active token simultaneously', async () => {
    const testUserId = 'usr_race_test_456';
    const testUser = {
      id: testUserId,
      email: 'race@bookwise.in',
      role: 'CUSTOMER',
    };

    const rawRefreshToken = jwt.sign({ userId: testUserId }, env.JWT_REFRESH_SECRET, { expiresIn: '7d' });
    const tokenHash = crypto.createHash('sha256').update(rawRefreshToken).digest('hex');

    let allUserTokensRevoked = false;

    const originalTransaction = prisma.$transaction;
    prisma.$transaction = (async (callback: any) => {
      const mockTx = {
        user: {
          findUnique: async () => testUser,
        },
        refreshToken: {
          findUnique: async () => ({
            id: 'tok_race_001',
            userId: testUserId,
            tokenHash,
            isRevoked: false, // Appears active initially
            expiresAt: new Date(Date.now() + 86400000),
          }),
          updateMany: async (args: any) => {
            // If claiming single token: simulate that another request claimed it first (count = 0)
            if (args.where?.id === 'tok_race_001') {
              return { count: 0 }; // Lost the atomic claim race
            }
            // If revoking all sessions
            if (args.where?.userId === testUserId && args.data?.isRevoked === true) {
              allUserTokensRevoked = true;
              return { count: 2 };
            }
            return { count: 0 };
          },
        },
      };

      return callback(mockTx);
    }) as any;

    try {
      await assert.rejects(
        async () => {
          await AuthService.rotateRefreshToken(rawRefreshToken);
        },
        (err: any) => {
          assert.ok(err instanceof AppError);
          assert.equal(err.code, 'REVOKED_TOKEN');
          assert.equal(err.statusCode, 401);
          return true;
        }
      );

      assert.equal(allUserTokensRevoked, true);
    } finally {
      prisma.$transaction = originalTransaction;
    }
  });
});
