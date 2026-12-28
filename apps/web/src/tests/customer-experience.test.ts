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
    assert.ok(bookingsSrc.includes('s.isAvailable'), 'bookings/page.tsx must check TimeSlot.isAvailable (not s.available)');
    assert.ok(bookingsSrc.includes('slot.startIso') && bookingsSrc.includes('slot.endIso'), 'bookings/page.tsx must read TimeSlot startIso/endIso');
    assert.ok(bookingsSrc.includes('getIstDateString'), 'bookings/page.tsx must use Asia/Kolkata date-only helper');
    assert.ok(bookingsSrc.includes('excludeBookingId'), 'bookings/page.tsx must pass excludeBookingId when fetching reschedule availability');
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

  it('Online payment and refund buttons stay gated until live payment gateway integration is enabled', () => {
    const bookingsSrc = fs.readFileSync(path.join(webRoot, 'app/bookings/page.tsx'), 'utf8');
    const modalSrc = fs.readFileSync(path.join(webRoot, 'components/payments/razorpay-checkout-modal.tsx'), 'utf8');
    assert.ok(
      bookingsSrc.includes("NEXT_PUBLIC_ENABLE_ONLINE_PAYMENTS === 'true'"),
      'bookings/page.tsx must gate unimplemented online payment and refund actions behind NEXT_PUBLIC_ENABLE_ONLINE_PAYMENTS'
    );
    assert.ok(
      modalSrc.includes("NEXT_PUBLIC_ENABLE_ONLINE_PAYMENTS === 'true'") ||
        modalSrc.includes('const onlinePaymentsEnabled = false'),
      'razorpay-checkout-modal.tsx must disable mock submission until live payment SDK is integrated'
    );
  });

  it('Confirmation page removes fabricated fallback booking data and distinguishes unpaid receipts', () => {
    const confSrc = fs.readFileSync(path.join(webRoot, 'app/bookings/confirmation/[id]/page.tsx'), 'utf8');
    const bookingsSrc = fs.readFileSync(path.join(webRoot, 'app/bookings/page.tsx'), 'utf8');
    const providerDashSrc = fs.readFileSync(path.join(webRoot, 'app/dashboard/provider/page.tsx'), 'utf8');

    assert.equal(confSrc.includes('Sawant Electrical Works'), false, 'confirmation page must not contain mock provider fallback');
    assert.equal(confSrc.includes('Arjun Verma'), false, 'confirmation page must not contain mock customer fallback');
    assert.equal(confSrc.includes('bw-mock-'), false, 'confirmation page must not contain bw-mock fallback');
    assert.ok(confSrc.includes('Payment Due at Service'), 'confirmation page must distinguish unpaid vs paid');
    assert.equal(bookingsSrc.includes('GST Invoice'), false, 'bookings/page.tsx must not label unpaid receipts as GST Invoice');
    assert.ok(bookingsSrc.includes('?reschedule=') || bookingsSrc.includes("params.get('reschedule')"), 'bookings/page.tsx must support ?reschedule= deep-link');
    assert.ok(providerDashSrc.includes('/bookings?reschedule='), 'Provider Hub must expose reschedule entry point');
  });
});
