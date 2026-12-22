import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { ApiClient, executeTokenRefresh } from '../lib/api';

// Minimal localStorage + window mock for Node test environment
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

describe('Frontend Token Refresh & Session Preservation (ApiClient)', () => {
  const originalWindow = (globalThis as any).window;
  const originalLocalStorage = (globalThis as any).localStorage;
  const originalFetch = globalThis.fetch;

  let storage: MemoryStorage;

  beforeEach(() => {
    storage = new MemoryStorage();
    (globalThis as any).window = {};
    (globalThis as any).localStorage = storage;
  });

  afterEach(() => {
    (globalThis as any).window = originalWindow;
    (globalThis as any).localStorage = originalLocalStorage;
    globalThis.fetch = originalFetch;
  });

  it('should update bw_token and return new token on successful 200 refresh', async () => {
    storage.setItem('bw_token', 'expired_access_token');

    globalThis.fetch = (async () =>
      ({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          data: { accessToken: 'fresh_access_token_123' },
        }),
      }) as Response) as typeof fetch;

    const result = await executeTokenRefresh();

    assert.equal(result.token, 'fresh_access_token_123');
    assert.equal(result.shouldClearAuth, false);
    assert.equal(storage.getItem('bw_token'), 'fresh_access_token_123');
  });

  it('should clear bw_token and mark shouldClearAuth on 401 refresh rejection', async () => {
    storage.setItem('bw_token', 'stale_token');

    globalThis.fetch = (async () =>
      ({
        ok: false,
        status: 401,
        json: async () => ({
          success: false,
          error: { code: 'INVALID_REFRESH_TOKEN', message: 'Invalid or expired refresh token' },
        }),
      }) as Response) as typeof fetch;

    const result = await executeTokenRefresh();

    assert.equal(result.token, null);
    assert.equal(result.shouldClearAuth, true);
    assert.equal(result.error?.code, 'INVALID_REFRESH_TOKEN');
    assert.equal(storage.getItem('bw_token'), null);
  });

  it('should clear bw_token and mark shouldClearAuth on 403 refresh rejection', async () => {
    storage.setItem('bw_token', 'stale_token');

    globalThis.fetch = (async () =>
      ({
        ok: false,
        status: 403,
        json: async () => ({
          success: false,
          error: { code: 'FORBIDDEN', message: 'Refresh denied' },
        }),
      }) as Response) as typeof fetch;

    const result = await executeTokenRefresh();

    assert.equal(result.token, null);
    assert.equal(result.shouldClearAuth, true);
    assert.equal(result.error?.code, 'FORBIDDEN');
    assert.equal(storage.getItem('bw_token'), null);
  });

  it('should preserve bw_token on 503 DATABASE_UNAVAILABLE during refresh', async () => {
    storage.setItem('bw_token', 'valid_session_token');

    globalThis.fetch = (async () =>
      ({
        ok: false,
        status: 503,
        json: async () => ({
          success: false,
          error: {
            code: 'DATABASE_UNAVAILABLE',
            message: 'Database service is temporarily unavailable.',
          },
        }),
      }) as Response) as typeof fetch;

    const result = await executeTokenRefresh();

    assert.equal(result.token, null);
    assert.equal(result.shouldClearAuth, false);
    assert.equal(result.error?.code, 'DATABASE_UNAVAILABLE');
    assert.equal(storage.getItem('bw_token'), 'valid_session_token');
  });

  it('should preserve bw_token on network failure during refresh', async () => {
    storage.setItem('bw_token', 'valid_session_token');

    globalThis.fetch = (async () => {
      throw new TypeError('Failed to fetch');
    }) as typeof fetch;

    const result = await executeTokenRefresh();

    assert.equal(result.token, null);
    assert.equal(result.shouldClearAuth, false);
    assert.equal(result.error?.code, 'NETWORK_ERROR');
    assert.equal(storage.getItem('bw_token'), 'valid_session_token');
  });

  it('should retry original API request once after successful refresh and prevent infinite loops', async () => {
    storage.setItem('bw_token', 'expired_token');

    let meCalls = 0;
    let refreshCalls = 0;

    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/auth/refresh')) {
        refreshCalls++;
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: { accessToken: 'new_token_abc' },
          }),
        } as Response;
      }

      meCalls++;
      // Return 401 on BOTH attempts to verify bounded retry (no infinite loop)
      return {
        ok: false,
        status: 401,
        json: async () => ({
          success: false,
          error: { code: 'INVALID_TOKEN', message: 'Still invalid' },
        }),
      } as Response;
    }) as typeof fetch;

    const res = await ApiClient.get('/auth/me');

    assert.equal(meCalls, 2, 'Should try original request + 1 retry max');
    assert.equal(refreshCalls, 1, 'Should refresh at most once per request');
    assert.equal(res.success, false);
  });

  it('should surface 503 DATABASE_UNAVAILABLE from ApiClient without clearing bw_token when refresh hits 503', async () => {
    storage.setItem('bw_token', 'existing_token');

    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/auth/refresh')) {
        return {
          ok: false,
          status: 503,
          json: async () => ({
            success: false,
            error: { code: 'DATABASE_UNAVAILABLE', message: 'DB waking up' },
          }),
        } as Response;
      }

      return {
        ok: false,
        status: 401,
        json: async () => ({
          success: false,
          error: { code: 'INVALID_TOKEN', message: 'Expired access token' },
        }),
      } as Response;
    }) as typeof fetch;

    const res = await ApiClient.get('/auth/me');

    assert.equal(res.success, false);
    assert.equal(res.error?.code, 'DATABASE_UNAVAILABLE');
    assert.equal(storage.getItem('bw_token'), 'existing_token');
  });
});
