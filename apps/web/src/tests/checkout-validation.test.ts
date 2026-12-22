import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { HoldSlotSchema, CreateBookingSchema } from '@bookwise/shared';
import {
  toUtcIsoFromIst,
  addMinutesToUtcIso,
  formatIstDate,
  formatIstTimeRange,
  formatIstDateTime,
} from '../lib/dateTime';

function formatApiError(error?: { message?: string; details?: Array<{ path?: string; message?: string }> }): string {
  if (!error) return 'Unable to confirm booking. Please verify your details and try again.';
  if (Array.isArray(error.details) && error.details.length > 0) {
    const detailMsgs = error.details
      .map((d) => (d.path ? `${d.path}: ${d.message}` : d.message))
      .filter(Boolean);
    if (detailMsgs.length > 0) {
      return detailMsgs.join(' • ');
    }
  }
  return error.message || 'Unable to confirm booking. Please verify your details and try again.';
}

describe('Checkout Timestamp & Validation Schema Alignment', () => {
  it('should convert IST date and time into ISO 8601 UTC string accepted by HoldSlotSchema and CreateBookingSchema', () => {
    const startTs = toUtcIsoFromIst('2026-12-21', '11:00');
    const endTs = toUtcIsoFromIst('2026-12-21', '11:30');

    assert.equal(startTs, '2026-12-21T05:30:00.000Z');
    assert.equal(endTs, '2026-12-21T06:00:00.000Z');

    const holdParsed = HoldSlotSchema.safeParse({
      providerId: 'b4cff677-b6db-4ee8-8bbc-72e5ef4be402',
      serviceId: '6602b224-2bae-4b84-b7fc-8c60582e548f',
      startTs,
      endTs,
    });
    assert.equal(holdParsed.success, true);

    const bookingParsed = CreateBookingSchema.safeParse({
      providerId: 'b4cff677-b6db-4ee8-8bbc-72e5ef4be402',
      serviceId: '6602b224-2bae-4b84-b7fc-8c60582e548f',
      startTs,
      endTs,
      customerAddress: '#402, Sea View Apartments, Linking Road, Andheri, Mumbai, Maharashtra 400053',
    });
    assert.equal(bookingParsed.success, true);
  });

  it('should handle early-morning IST to previous-UTC-day boundary accurately', () => {
    const startTs = toUtcIsoFromIst('2026-12-21', '01:00');
    assert.equal(startTs, '2026-12-20T19:30:00.000Z');
    assert.ok(formatIstDate(startTs).includes('21 Dec 2026'));
  });

  it('should handle late-night IST year-end rollover cleanly when adding duration minutes', () => {
    const startTs = toUtcIsoFromIst('2026-12-31', '23:30');
    const endTs = addMinutesToUtcIso(startTs, 60);

    assert.equal(startTs, '2026-12-31T18:00:00.000Z');
    assert.equal(endTs, '2026-12-31T19:00:00.000Z');
    assert.ok(formatIstDate(endTs).includes('1 Jan 2027'));
  });

  it('should format UTC booking timestamps consistently as IST in Asia/Kolkata', () => {
    const range = formatIstTimeRange('2026-12-21T05:30:00.000Z', '2026-12-21T06:00:00.000Z');
    assert.equal(range, '11:00 AM – 11:30 AM IST');

    const dateTime = formatIstDateTime('2026-12-21T05:30:00.000Z');
    assert.ok(dateTime.toLowerCase().includes('11:00'));
    assert.ok(dateTime.includes('21 Dec 2026'));
  });

  it('should format detailed Zod validation errors into readable field messages', () => {
    const formatted = formatApiError({
      message: 'Validation error',
      details: [
        { path: 'customerAddress', message: 'Delivery/Service address is required' },
      ],
    });

    assert.equal(formatted, 'customerAddress: Delivery/Service address is required');
  });
});
