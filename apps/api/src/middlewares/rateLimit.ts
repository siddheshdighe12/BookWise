import { Request, Response, NextFunction } from 'express';
import { sendError } from '../utils/response';

export interface RateLimitOptions {
  windowMs: number;
  maxRequests: number;
  keyPrefix: string;
  message?: string;
}

interface RateBucket {
  count: number;
  resetAt: number;
}

/**
 * In-memory per-IP rate limiter for API endpoints.
 * Note: For horizontally scaled multi-instance deployments, back buckets with Redis
 * (via REDIS_URL) so rate limits are shared across processes.
 * Skipped during automated `NODE_ENV=test` unless explicitly opted in via `x-enforce-rate-limit: true`.
 */
export function createRateLimiter(options: RateLimitOptions) {
  const buckets = new Map<string, RateBucket>();

  const cleanupInterval = setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of buckets.entries()) {
      if (bucket.resetAt <= now) {
        buckets.delete(key);
      }
    }
  }, Math.max(options.windowMs, 60_000));

  if (typeof cleanupInterval.unref === 'function') {
    cleanupInterval.unref();
  }

  return (req: Request, res: Response, next: NextFunction) => {
    const isTestEnv = process.env.NODE_ENV === 'test';
    const enforceInTest = req.headers['x-enforce-rate-limit'] === 'true';
    if ((isTestEnv && !enforceInTest) || process.env.DISABLE_RATE_LIMIT === 'true') {
      return next();
    }

    // Rely on Express's trust-proxy resolved `req.ip` first so untrusted raw X-Forwarded-For headers cannot spoof rate limits.
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';

    const key = `${options.keyPrefix}:${clientIp}`;
    const now = Date.now();
    let bucket = buckets.get(key);

    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 1, resetAt: now + options.windowMs };
      buckets.set(key, bucket);
    } else {
      bucket.count += 1;
    }

    const remaining = Math.max(0, options.maxRequests - bucket.count);
    const resetSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));

    res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(remaining));
    res.setHeader('X-RateLimit-Reset', String(Math.ceil(bucket.resetAt / 1000)));

    if (bucket.count > options.maxRequests) {
      res.setHeader('Retry-After', String(resetSeconds));
      return sendError(
        res,
        options.message || 'Too many requests. Please wait a moment and try again.',
        429,
        'RATE_LIMIT_EXCEEDED'
      );
    }

    return next();
  };
}

export const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 25,
  keyPrefix: 'auth',
  message: 'Too many authentication attempts. Please wait 15 minutes and try again.',
});

export const uploadRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 20,
  keyPrefix: 'upload',
  message: 'Too many upload requests. Please try again shortly.',
});

export const apiRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 300,
  keyPrefix: 'api',
});
