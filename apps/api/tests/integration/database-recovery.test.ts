process.env.NODE_ENV = 'test';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isTransientDatabaseError,
  withDbRetry,
} from '../../src/config/databaseRecovery';
import { AppError, errorHandler } from '../../src/middlewares/errorHandler';

describe('Neon Database Recovery & Transient Error Handling', () => {
  describe('isTransientDatabaseError Categorization', () => {
    it('should classify Prisma connection errors as transient (P1001, P1002, P1008, P1017, P2024, P2028)', () => {
      assert.equal(isTransientDatabaseError({ code: 'P1001' }), true);
      assert.equal(isTransientDatabaseError({ code: 'P1002' }), true);
      assert.equal(isTransientDatabaseError({ code: 'P1008' }), true);
      assert.equal(isTransientDatabaseError({ code: 'P1017' }), true);
      assert.equal(isTransientDatabaseError({ code: 'P2024' }), true);
      assert.equal(isTransientDatabaseError({ code: 'P2028' }), true);
    });

    it('should classify PostgreSQL shutdown/suspension codes as transient (57P01, 57P02, 57P03, 08006)', () => {
      assert.equal(isTransientDatabaseError({ code: '57P01' }), true);
      assert.equal(isTransientDatabaseError({ code: '57P02' }), true);
      assert.equal(isTransientDatabaseError({ code: '57P03' }), true);
      assert.equal(isTransientDatabaseError({ code: '08006' }), true);
    });

    it('should classify PrismaClientInitializationError and network disconnect messages as transient', () => {
      assert.equal(isTransientDatabaseError({ name: 'PrismaClientInitializationError', message: 'Can not connect' }), true);
      assert.equal(isTransientDatabaseError(new Error("Can't reach database server")), true);
      assert.equal(isTransientDatabaseError(new Error('Server has closed the connection')), true);
      assert.equal(isTransientDatabaseError(new Error('Connection pool timeout')), true);
      assert.equal(isTransientDatabaseError(new Error('read ECONNRESET')), true);
    });

    it('should NOT classify application errors, auth errors, or validation errors as transient', () => {
      assert.equal(isTransientDatabaseError(new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS')), false);
      assert.equal(isTransientDatabaseError(new AppError('Validation error', 422, 'VALIDATION_ERROR')), false);
      assert.equal(isTransientDatabaseError({ name: 'ZodError', errors: [] }), false);
      assert.equal(isTransientDatabaseError({ isAppError: true, statusCode: 403 }), false);
    });

    it('should NOT classify non-transient Prisma errors as transient (P1000, P2002, P2003, P2025)', () => {
      // P1000: Invalid DB credentials (should not be retried blindly)
      assert.equal(isTransientDatabaseError({ code: 'P1000' }), false);
      // P2002: Unique constraint violation
      assert.equal(isTransientDatabaseError({ code: 'P2002' }), false);
      // P2003: Foreign key violation
      assert.equal(isTransientDatabaseError({ code: 'P2003' }), false);
      // P2025: Record not found
      assert.equal(isTransientDatabaseError({ code: 'P2025' }), false);
    });
  });

  describe('withDbRetry Execution & Backoff', () => {
    it('should succeed immediately if the operation does not fail', async () => {
      let callCount = 0;
      const result = await withDbRetry(async () => {
        callCount++;
        return 'success';
      });

      assert.equal(result, 'success');
      assert.equal(callCount, 1);
    });

    it('should retry transient errors and succeed once the connection recovers', async () => {
      let callCount = 0;
      const result = await withDbRetry(
        async () => {
          callCount++;
          if (callCount < 3) {
            const err: any = new Error("Can't reach database server");
            err.code = 'P1001';
            throw err;
          }
          return 'recovered_data';
        },
        { maxRetries: 3, baseDelayMs: 5, maxDelayMs: 20 }
      );

      assert.equal(result, 'recovered_data');
      assert.equal(callCount, 3);
    });

    it('should immediately fail and NOT retry on non-transient application errors', async () => {
      let callCount = 0;
      await assert.rejects(
        async () => {
          await withDbRetry(
            async () => {
              callCount++;
              throw new AppError('Invalid credentials', 401, 'INVALID_CREDENTIALS');
            },
            { maxRetries: 3, baseDelayMs: 5 }
          );
        },
        (err: any) => {
          assert.equal(err.statusCode, 401);
          assert.equal(err.code, 'INVALID_CREDENTIALS');
          return true;
        }
      );

      assert.equal(callCount, 1, 'Should not retry on 401');
    });

    it('should throw after reaching maximum retries if database remains offline', async () => {
      let callCount = 0;
      await assert.rejects(
        async () => {
          await withDbRetry(
            async () => {
              callCount++;
              const err: any = new Error("Can't reach database server");
              err.code = 'P1001';
              throw err;
            },
            { maxRetries: 2, baseDelayMs: 5, maxDelayMs: 15 }
          );
        },
        (err: any) => {
          assert.equal(err.code, 'P1001');
          return true;
        }
      );

      assert.equal(callCount, 3); // Initial attempt + 2 retries
    });
  });

  describe('Central Error Handler Database Outage Mapping', () => {
    it('should map transient database errors to HTTP 503 DATABASE_UNAVAILABLE', () => {
      const dbErr: any = new Error("Can't reach database server");
      dbErr.code = 'P1001';

      let status = 0;
      let body: any = null;
      const res: any = {
        status(s: number) {
          status = s;
          return this;
        },
        json(b: any) {
          body = b;
          return this;
        },
      };

      errorHandler(dbErr, {} as any, res, () => {});

      assert.equal(status, 503);
      assert.equal(body.success, false);
      assert.equal(body.error?.code, 'DATABASE_UNAVAILABLE');
    });

    it('should preserve standard 401 errors for authentication failures', () => {
      const authErr = new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');

      let status = 0;
      let body: any = null;
      const res: any = {
        status(s: number) {
          status = s;
          return this;
        },
        json(b: any) {
          body = b;
          return this;
        },
      };

      errorHandler(authErr, {} as any, res, () => {});

      assert.equal(status, 401);
      assert.equal(body.success, false);
      assert.equal(body.error?.code, 'INVALID_CREDENTIALS');
    });
  });
});
