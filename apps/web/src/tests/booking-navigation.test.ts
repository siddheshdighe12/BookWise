import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

describe('Booking Navigation Fix (Messages Hub & Notification Bell -> /bookings/[id])', () => {
  const webRoot = path.resolve(__dirname, '..');

  it('canonical booking detail route /bookings/[id]/page.tsx exists and loads real booking data with error handling', () => {
    const detailPath = path.join(webRoot, 'app/bookings/[id]/page.tsx');
    assert.ok(fs.existsSync(detailPath), 'apps/web/src/app/bookings/[id]/page.tsx must exist');

    const src = fs.readFileSync(detailPath, 'utf8');
    assert.ok(src.includes('/bookings/${bookingId}'), 'must fetch GET /api/v1/bookings/:id');
    assert.ok(src.includes('FORBIDDEN'), 'must handle unauthorized 403 access');
    assert.ok(src.includes('NOT_FOUND'), 'must handle missing/invalid booking 404');
    assert.ok(src.includes('DATABASE_UNAVAILABLE'), 'must handle 503 DATABASE_UNAVAILABLE with retry');
    assert.ok(src.includes('formatIstDate'), 'must format appointment date in Asia/Kolkata');
    assert.ok(src.includes('formatIstTimeRange'), 'must format appointment time in Asia/Kolkata');
  });

  it('Messages Hub View Booking uses database bookingId (not bookingNumber) and links to /bookings/[id]', () => {
    const msgSrc = fs.readFileSync(path.join(webRoot, 'app/messages/page.tsx'), 'utf8');
    assert.ok(
      msgSrc.includes('href={`/bookings/${selectedConversation.bookingId}`}'),
      'Messages Hub View Booking must link to /bookings/${selectedConversation.bookingId}'
    );
    assert.equal(
      msgSrc.includes('href={`/bookings/${selectedConversation.bookingNumber}`}'),
      false,
      'Messages Hub must not use human-readable bookingNumber as route ID'
    );
  });

  it('Notification Bell safely resolves booking links and handles missing/invalid metadata', () => {
    const bellSrc = fs.readFileSync(path.join(webRoot, 'components/notifications/notification-bell.tsx'), 'utf8');
    assert.ok(bellSrc.includes('resolveNotificationLink'), 'NotificationBell must sanitize/validate notif.link');
    assert.ok(bellSrc.includes('/bookings/undefined'), 'NotificationBell must guard against /bookings/undefined');
    assert.ok(bellSrc.includes('/notifications/${notif.id}/read'), 'NotificationBell must mark only clicked notification read');
  });
});
