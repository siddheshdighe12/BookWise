process.env.NODE_ENV = 'test';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import express, { Request, Response, NextFunction } from 'express';
import { errorHandler } from '../../src/middlewares/errorHandler';
import { createTestClient } from '../helpers/test-client';

describe('Database Integrity & Constraint Violation Mapping Tests', () => {
  describe('PostgreSQL Exclusion Constraint (23P01) Handling', () => {
    it('should map PostgreSQL 23P01 exclusion violation to 409 SLOT_ALREADY_BOOKED', async () => {
      const app = express();
      app.get('/test/exclusion-error', (req: Request, res: Response, next: NextFunction) => {
        const exclusionErr: any = new Error('conflicting key value violates exclusion constraint "no_overlapping_bookings"');
        exclusionErr.code = '23P01';
        return next(exclusionErr);
      });
      app.use(errorHandler);

      const client = createTestClient(app);
      const res = await client({
        method: 'GET',
        url: '/test/exclusion-error',
      });

      assert.equal(res.status, 409);
      assert.equal(res.body.success, false);
      assert.equal(res.body.error?.code, 'SLOT_ALREADY_BOOKED');
      assert.ok(res.body.error?.message?.includes('already been booked'));
    });
  });

  describe('Prisma Unique Constraint (P2002) Handling', () => {
    it('should map Prisma P2002 unique constraint violation to 409 CONFLICT', async () => {
      const app = express();
      app.get('/test/unique-error', (req: Request, res: Response, next: NextFunction) => {
        const uniqueErr: any = new Error('Unique constraint failed on the fields: (`email`)');
        uniqueErr.code = 'P2002';
        uniqueErr.meta = { target: 'email' };
        return next(uniqueErr);
      });
      app.use(errorHandler);

      const client = createTestClient(app);
      const res = await client({
        method: 'GET',
        url: '/test/unique-error',
      });

      assert.equal(res.status, 409);
      assert.equal(res.body.success, false);
      assert.equal(res.body.error?.code, 'CONFLICT');
      assert.ok(res.body.error?.message?.includes('email'));
    });
  });

  describe('Financial Decimal Precision & Indian GST Split Validation', () => {
    it('should calculate exact Rupee/Paise splits without floating point drift', () => {
      // Test cases with various service amounts in INR
      const testCases = [
        { total: 500, expectedBase: 423.73, expectedGst: 76.27, expectedCgst: 38.14, expectedSgst: 38.14 },
        { total: 1180, expectedBase: 1000.00, expectedGst: 180.00, expectedCgst: 90.00, expectedSgst: 90.00 },
        { total: 2999, expectedBase: 2541.53, expectedGst: 457.47, expectedCgst: 228.74, expectedSgst: 228.74 },
      ];

      for (const tc of testCases) {
        const baseAmount = Math.round((tc.total / 1.18) * 100) / 100;
        const totalGst = Math.round((tc.total - baseAmount) * 100) / 100;
        const cgst = Math.round((totalGst / 2) * 100) / 100;
        const sgst = Math.round((totalGst / 2) * 100) / 100;

        assert.equal(baseAmount, tc.expectedBase);
        assert.equal(totalGst, tc.expectedGst);
        assert.equal(cgst, tc.expectedCgst);
        assert.equal(sgst, tc.expectedSgst);

        // Platform commission: 10% of base amount
        const commission = Math.round(baseAmount * 0.10 * 100) / 100;
        const providerPayout = Math.round((tc.total - commission) * 100) / 100;

        // Payout + commission must equal total amount
        assert.equal(Math.round((providerPayout + commission) * 100) / 100, tc.total);
      }
    });
  });
});
