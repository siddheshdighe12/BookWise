import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { sendError } from '../utils/response';
import { isTransientDatabaseError } from '../config/databaseRecovery';

export class AppError extends Error {
  constructor(
    public message: string,
    public statusCode: number = 400,
    public code: string = 'APP_ERROR',
    public details?: any
  ) {
    super(message);
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export function errorHandler(
  err: any,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  next: NextFunction
) {
  if (err instanceof ZodError) {
    return sendError(
      res,
      'Validation error',
      422,
      'VALIDATION_ERROR',
      err.errors.map((e) => ({
        path: e.path.join('.'),
        message: e.message,
      }))
    );
  }

  if (err instanceof AppError) {
    return sendError(res, err.message, err.statusCode, err.code, err.details);
  }

  // Handle body-parser JSON parsing errors
  if (
    (err instanceof SyntaxError && 'status' in err && (err as any).status === 400) ||
    err?.type === 'entity.parse.failed'
  ) {
    return sendError(res, 'Malformed JSON in request body', 400, 'BAD_REQUEST');
  }

  // PostgreSQL Exclusion Constraint violation code for overlapping ranges: 23P01 (exclusion_violation)
  if (err?.code === '23P01') {
    return sendError(
      res,
      'This time slot has already been booked. Please choose an alternative time slot.',
      409,
      'SLOT_ALREADY_BOOKED'
    );
  }

  // Unique constraint violation in Prisma: P2002
  if (err?.code === 'P2002') {
    const fields = err.meta?.target || 'field';
    return sendError(
      res,
      `A record with this ${fields} already exists.`,
      409,
      'CONFLICT'
    );
  }

  // Genuine database connectivity outage or Neon compute cold-start failure after all retries
  if (isTransientDatabaseError(err) || err?.name === 'PrismaClientInitializationError') {
    console.error('[Database Unavailable]', err.message || err);
    return sendError(
      res,
      'Database service is temporarily unavailable. Please try again shortly.',
      503,
      'DATABASE_UNAVAILABLE'
    );
  }

  console.error('[Unhandled Error]', err);

  const safeMessage =
    process.env.NODE_ENV === 'production'
      ? 'An unexpected internal server error occurred'
      : err.message || 'An unexpected internal server error occurred';

  return sendError(res, safeMessage, 500, 'INTERNAL_SERVER_ERROR');
}
