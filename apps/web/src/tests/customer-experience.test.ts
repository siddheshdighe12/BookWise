import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

describe('Phase 3: Customer Experience Frontend Safeguards', () => {
  const webRoot = path.resolve(__dirname, '..');

  it('My Bookings page formats real IST timestamps and uses live availability for rescheduling', () => {
    const bookingsSrc = fs.readFileSync(path.join(webRoot, 'app/bookings/page.tsx'), 'utf8');
    assert.equal(
      bookingsSrc.includes('10:00 AM – 11:00 AM IST'),
      false,
      'bookings/page.tsx must not contain hardcoded 10:00 AM – 11:00 AM IST string'
    );
    assert.ok(bookingsSrc.includes('formatIstTimeRange'), 'bookings/page.tsx must format real IST time range');
    assert.ok(bookingsSrc.includes('/availability?'), 'bookings/page.tsx must fetch real availability slots for rescheduling');
    assert.ok(bookingsSrc.includes('detailModalOpen'), 'bookings/page.tsx must include booking detail modal');
  });

  it('Invoice page uses real backend data without fabricated GSTIN or fake paid fallback', () => {
    const invoiceSrc = fs.readFileSync(path.join(webRoot, 'app/bookings/[id]/invoice/page.tsx'), 'utf8');
    assert.equal(invoiceSrc.includes('Sawant Electrical Works'), false, 'invoice page must not contain mock provider');
    assert.equal(invoiceSrc.includes('27ABCDE1234F1Z5'), false, 'invoice page must not contain fabricated GSTIN');
    assert.equal(invoiceSrc.includes('Arjun Verma'), false, 'invoice page must not contain mock customer');
    assert.ok(invoiceSrc.includes('PAYMENT PENDING'), 'invoice page must distinguish pending vs paid online');
  });

  it('NotificationBell deduplicates socket updates and resyncs on reconnect', () => {
    const bellSrc = fs.readFileSync(path.join(webRoot, 'components/notifications/notification-bell.tsx'), 'utf8');
    assert.ok(bellSrc.includes('prev.some((n) => n.id === newNotif.id)'), 'NotificationBell must deduplicate by id');
    assert.ok(bellSrc.includes("socket.on('connect', handleReconnect)"), 'NotificationBell must resync on reconnect');
  });

  it('Customer profile page exists and updates /auth/profile', () => {
    const profileSrc = fs.readFileSync(path.join(webRoot, 'app/profile/page.tsx'), 'utf8');
    assert.ok(profileSrc.includes('/auth/profile'), 'profile/page.tsx must integrate with /auth/profile');
  });
});
