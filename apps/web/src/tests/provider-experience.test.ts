import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

describe('Phase 4: Provider Hub Frontend Real-Data Safeguards', () => {
  const webRoot = path.resolve(__dirname, '..');

  it('Provider Hub removes all hardcoded analytics fallbacks and fake exceptions', () => {
    const src = fs.readFileSync(path.join(webRoot, 'app/dashboard/provider/page.tsx'), 'utf8');

    assert.equal(src.includes('48650'), false, 'must not contain hardcoded 48650 GMV fallback');
    assert.equal(src.includes('41228.81'), false, 'must not contain hardcoded GST fallback');
    assert.equal(src.includes('Diwali Celebration Holiday'), false, 'must not contain hardcoded Diwali exception');
    assert.equal(src.includes('82.4%'), false, 'must not contain hardcoded 82.4% conversion fallback');

    assert.ok(src.includes('/providers/me/availability/exceptions'), 'must persist availability exceptions via API');
    assert.ok(src.includes('/bookings/${bookingId}/${action}'), 'must support real provider booking transitions');
    assert.ok(src.includes('totalBookingValue'), 'must display real totalBookingValue vs collectedPayments');
  });
});
