import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { AppError } from '../middlewares/errorHandler';

export const DEFAULT_SUPABASE_STORAGE_BUCKET = 'provider-photos';

export interface SupabaseStorageConfig {
  url: string;
  secretKey: string;
  bucket: string;
}

type SupabaseClientOverride = Pick<SupabaseClient, 'storage'> | null;

let cachedKey = '';
let cachedClient: SupabaseClient | null = null;
let testClientOverride: SupabaseClientOverride = null;

/**
 * Allows automated tests to inject an isolated in-memory Supabase Storage mock
 * without touching live credentials or outbound network.
 */
export function setSupabaseClientOverrideForTest(client: SupabaseClientOverride) {
  testClientOverride = client;
}

function isPlaceholderValue(value?: string): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  return (
    !trimmed ||
    trimmed.startsWith('your_') ||
    trimmed.startsWith('CHANGE_ME')
  );
}

/**
 * Reads and validates server-only Supabase Storage configuration from environment variables.
 */
export function getSupabaseStorageConfig(): SupabaseStorageConfig {
  const url = process.env.SUPABASE_URL?.trim() || '';
  const secretKey = process.env.SUPABASE_SECRET_KEY?.trim() || '';
  const bucket = process.env.SUPABASE_STORAGE_BUCKET?.trim() || DEFAULT_SUPABASE_STORAGE_BUCKET;

  if (isPlaceholderValue(url) || isPlaceholderValue(secretKey) || !bucket) {
    throw new AppError(
      'Image storage service is not configured on the server',
      503,
      'STORAGE_UNAVAILABLE'
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new AppError(
      'Image storage configuration is invalid on the server',
      503,
      'STORAGE_UNAVAILABLE'
    );
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new AppError(
      'Image storage configuration is invalid on the server',
      503,
      'STORAGE_UNAVAILABLE'
    );
  }

  return { url: url.replace(/\/+$/, ''), secretKey, bucket };
}

/**
 * Initializes or returns the singleton backend-only Supabase client.
 * Never exposed to frontend code.
 */
export function getSupabaseStorageClient(): Pick<SupabaseClient, 'storage'> & { bucket: string } {
  const config = getSupabaseStorageConfig();

  if (testClientOverride) {
    return {
      storage: testClientOverride.storage,
      bucket: config.bucket,
    };
  }

  const nextCacheKey = `${config.url}::${config.secretKey}`;
  if (!cachedClient || cachedKey !== nextCacheKey) {
    const realtimeTransport =
      typeof globalThis.WebSocket !== 'undefined'
        ? (globalThis.WebSocket as any)
        : (class NoopRealtimeTransport {} as any);

    cachedClient = createClient(config.url, config.secretKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      realtime: {
        transport: realtimeTransport,
      },
    });
    cachedKey = nextCacheKey;
  }

  return {
    storage: cachedClient.storage,
    bucket: config.bucket,
  };
}
