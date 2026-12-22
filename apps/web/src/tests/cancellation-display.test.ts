import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  formatCancellationActorLabel,
  formatCancellationSummary,
} from '../lib/cancellationDisplay';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

test('formatCancellationActorLabel renders accurate actor labels from backend role', () => {
  assert.equal(formatCancellationActorLabel('PROVIDER'), 'Cancelled by Provider');
  assert.equal(formatCancellationActorLabel('CUSTOMER'), 'Cancelled by Customer');
  assert.equal(formatCancellationActorLabel('ADMIN'), 'Cancelled by Admin');
  assert.equal(formatCancellationActorLabel(null), null);
  assert.equal(formatCancellationActorLabel(undefined), null);
});

test('formatCancellationSummary combines backend actor and reason without defaulting to customer', () => {
  assert.equal(
    formatCancellationSummary({
      cancelledByRole: 'PROVIDER',
      cancelledByName: 'Shree Ganesh Electrical Works',
      cancellationReason: 'Unavailable due to emergency',
    }),
    'Cancelled by Provider: Unavailable due to emergency'
  );

  assert.equal(
    formatCancellationSummary({
      cancelledByRole: 'CUSTOMER',
      cancellationReason: 'Schedule changed',
    }),
    'Cancelled by Customer: Schedule changed'
  );

  assert.equal(
    formatCancellationSummary({
      cancelledByRole: 'ADMIN',
      cancellationReason: 'Mutual cancellation',
    }),
    'Cancelled by Admin: Mutual cancellation'
  );

  // Legacy cancelled record without audit actor metadata should never fabricate "Requested by customer"
  assert.equal(
    formatCancellationSummary({
      cancelledByRole: null,
      cancellationReason: 'Shop closed',
    }),
    'Cancelled: Shop closed'
  );

  assert.equal(
    formatCancellationSummary({
      cancelledByRole: null,
      cancellationReason: null,
    }),
    'Cancelled'
  );
});

test('frontend booking pages do not contain hardcoded "Requested by customer" fallback', () => {
  const webAppRoot = path.resolve(__dirname, '..');
  const filesToCheck = [
    path.join(webAppRoot, 'app', 'bookings', 'page.tsx'),
    path.join(webAppRoot, 'app', 'bookings', '[id]', 'page.tsx'),
    path.join(webAppRoot, 'app', 'dashboard', 'provider', 'page.tsx'),
    path.join(webAppRoot, 'app', 'dashboard', 'admin', 'page.tsx'),
  ];

  for (const filePath of filesToCheck) {
    const source = fs.readFileSync(filePath, 'utf8');
    assert.ok(
      !source.includes('Requested by customer'),
      `${path.basename(filePath)} must not infer "Requested by customer"`
    );
  }
});
