import { PrismaClient } from '@prisma/client';
import { AppError } from '../middlewares/errorHandler';

/**
 * Determines whether a given database error is transient (e.g. Neon compute cold start,
 * automatic suspension wake-up, connection pool timeout, or network glitch).
 *
 * Explicitly rejects non-transient errors such as invalid credentials, schema/validation
 * errors, unique constraint violations, or standard application logic errors.
 */
export function isTransientDatabaseError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }

  const err = error as Record<string, any>;

  // Never retry application errors, validation errors, or auth business logic
  if (err instanceof AppError || err.isAppError || err.name === 'AppError' || err.name === 'ZodError') {
    return false;
  }

  // 1. Prisma Known Request Error Codes
  const code = err.code || err?.originalError?.code;
  if (typeof code === 'string') {
    // P1001: Can't reach database server at {database_host}:{database_port}
    // P1002: The database server was reached but timed out
    // P1008: Operations timed out after {time}
    // P1017: Server has closed the connection
    // P2024: Timed out fetching a new connection from the connection pool
    // P2028: Transaction API error (e.g. transaction timeout or closed connection)
    if (['P1001', 'P1002', 'P1008', 'P1017', 'P2024', 'P2028'].includes(code)) {
      return true;
    }

    // PostgreSQL SQLSTATE codes for connection/shutdown:
    // 57P01: admin_shutdown (Neon compute suspend)
    // 57P02: crash_shutdown
    // 57P03: cannot_connect_now (Neon compute wake-up in progress)
    // 08000, 08001, 08003, 08004, 08006: Connection exceptions
    if (['57P01', '57P02', '57P03', '08000', '08001', '08003', '08004', '08006'].includes(code)) {
      return true;
    }

    // Explicitly non-transient Prisma codes (unique, fk, not found, wrong db user/pass)
    if (['P1000', 'P2000', 'P2002', 'P2003', 'P2025'].includes(code)) {
      return false;
    }
  }

  // 2. Prisma Engine / Initialization Errors
  if (
    err.name === 'PrismaClientInitializationError' ||
    err.name === 'PrismaClientRustPanicError'
  ) {
    return true;
  }

  // 3. Socket / Network / Connection Pool Messages
  const message = typeof err.message === 'string' ? err.message : '';
  if (
    message.includes("Can't reach database server") ||
    message.includes('Server has closed the connection') ||
    message.includes('Connection terminated unexpectedly') ||
    message.includes('Connection pool timeout') ||
    message.includes('timed out fetching a new connection') ||
    message.includes('ECONNRESET') ||
    message.includes('ETIMEDOUT') ||
    message.includes('ECONNREFUSED') ||
    message.includes('EPIPE') ||
    message.includes('Connection lost')
  ) {
    return true;
  }

  return false;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
}

/**
 * Executes an asynchronous database operation with bounded retry and exponential backoff
 * when transient connectivity errors occur (e.g. Neon serverless compute resuming).
 */
export async function withDbRetry<T>(
  operation: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const isTest = process.env.NODE_ENV === 'test';
  const maxRetries = options.maxRetries ?? 3;
  const baseDelayMs = options.baseDelayMs ?? (isTest ? 10 : 600);
  const maxDelayMs = options.maxDelayMs ?? (isTest ? 50 : 3000);

  let attempt = 0;

  while (true) {
    try {
      return await operation();
    } catch (error) {
      attempt++;
      if (attempt > maxRetries || !isTransientDatabaseError(error)) {
        throw error;
      }

      // Exponential backoff: baseDelay * 2^(attempt - 1)
      const delay = Math.min(baseDelayMs * Math.pow(2, attempt - 1), maxDelayMs);
      if (!isTest) {
        console.warn(
          `[Neon Recovery] Database transient error encountered (attempt ${attempt}/${maxRetries}). Retrying in ${delay}ms...`
        );
      }

      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

/**
 * Attaches a bounded connection recovery middleware to the PrismaClient instance.
 */
export function attachPrismaRecovery(client: PrismaClient): void {
  client.$use(async (params, next) => {
    return withDbRetry(() => next(params), {
      maxRetries: 3,
      baseDelayMs: 600,
      maxDelayMs: 3000,
    });
  });
}
