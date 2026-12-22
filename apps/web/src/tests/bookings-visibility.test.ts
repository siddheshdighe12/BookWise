import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

// Note: useBookingsStore uses '@/lib/api' alias, so we test via tsconfig-aware or direct relative check
// and also verify no demo booking IDs remain in bookings/page.tsx.
import { ApiClient } from '../lib/api';

class MemoryStorage {
  private store = new Map<string, string>();
  getItem(key: string) {
    return this.store.has(key) ? this.store.get(key)! : null;
  }
  setItem(key: string, value: string) {
    this.store.set(key, String(value));
  }
  removeItem(key: string) {
    this.store.delete(key);
  }
  clear() {
    this.store.clear();
  }
}

describe('Customer Bookings Visibility & Refresh Behavior', () => {
  const originalWindow = (globalThis as any).window;
  const originalLocalStorage = (globalThis as any).localStorage;
  const originalFetch = globalThis.fetch;

  let storage: MemoryStorage;

  beforeEach(() => {
    storage = new MemoryStorage();
    storage.setItem('bw_token', 'valid_customer_token');
    (globalThis as any).window = {};
    (globalThis as any).localStorage = storage;
  });

  afterEach(() => {
    (globalThis as any).window = originalWindow;
    (globalThis as any).localStorage = originalLocalStorage;
    globalThis.fetch = originalFetch;
  });

  it('should return an empty list when customer has no real bookings (no demo fallback)', async () => {
    globalThis.fetch = (async () =>
      ({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          data: [],
        }),
      }) as Response) as typeof fetch;

    const res = await ApiClient.get<any[]>('/bookings/my');
    assert.equal(res.success, true);
    assert.deepEqual(res.data, []);
  });

  it('should reflect newly created booking when bookings list is refetched after creation', async () => {
    const dbBookings: any[] = [];

    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/bookings') && init?.method === 'POST') {
        const created = {
          id: 'real_bkg_001',
          bookingNumber: 'BW-100200-301',
          status: 'confirmed',
          totalAmount: 450,
          service: { id: 'srv-real-1', title: 'AC Service', durationMinutes: 60, price: 450 },
          provider: { id: 'prov-real-1', businessName: 'Shree Ganesh Electrical Works' },
        };
        dbBookings.push(created);
        return {
          ok: true,
          status: 201,
          json: async () => ({ success: true, data: created }),
        } as Response;
      }

      if (url.endsWith('/bookings/my')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: [...dbBookings] }),
        } as Response;
      }

      throw new Error(`Unexpected fetch: ${url}`);
    }) as typeof fetch;

    const beforeRes = await ApiClient.get<any[]>('/bookings/my');
    assert.equal(beforeRes.data?.length, 0);

    const createRes = await ApiClient.post<any>('/bookings', {
      providerId: 'prov-real-1',
      serviceId: 'srv-real-1',
      startTs: new Date(Date.now() + 86400000).toISOString(),
      endTs: new Date(Date.now() + 90000000).toISOString(),
      customerAddress: 'Andheri West, Mumbai 400053',
    });
    assert.equal(createRes.success, true);
    assert.equal(createRes.data.id, 'real_bkg_001');

    const afterRes = await ApiClient.get<any[]>('/bookings/my');
    assert.equal(afterRes.success, true);
    assert.equal(afterRes.data?.length, 1);
    assert.equal(afterRes.data?.[0].id, 'real_bkg_001');
  });

  it('should not contain hardcoded demo bookings (b-demo-*) or bw-mock fallback in customer bookings/checkout pages', () => {
    const bookingsPageSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'apps/web/src/app/bookings/page.tsx'),
      'utf8'
    );
    const checkoutPageSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'apps/web/src/app/bookings/checkout/page.tsx'),
      'utf8'
    );

    assert.equal(bookingsPageSrc.includes('b-demo-'), false, 'bookings/page.tsx must not contain b-demo-*');
    assert.equal(bookingsPageSrc.includes('Switchboard & MCB Tripping Diagnostic'), false);
    assert.equal(checkoutPageSrc.includes('bw-mock-'), false, 'checkout/page.tsx must not fabricate bw-mock-*');
    assert.equal(checkoutPageSrc.includes('MOCK_PROVIDERS'), false, 'checkout/page.tsx must not fall back to MOCK_PROVIDERS');
  });
});
