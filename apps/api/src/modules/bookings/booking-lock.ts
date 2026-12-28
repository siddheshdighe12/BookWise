import { Prisma } from '@prisma/client';

export const BOOKING_TRANSACTION_OPTIONS = {
  maxWait: 10000,
  timeout: 15000,
} as const;

/**
 * Serializes booking operations for the same provider.
 *
 * Must be called inside an interactive Prisma transaction so the advisory lock
 * binds to the transaction connection and releases automatically on commit/rollback.
 * Hash collisions only cause extra serialization between providers, never false acceptance.
 */
export async function acquireProviderBookingLock(
  tx: Prisma.TransactionClient,
  providerId: string
): Promise<void> {
  await tx.$queryRaw`
    SELECT pg_advisory_xact_lock(
      hashtextextended(${providerId}, 0)
    )::text
  `;
}

export interface FindConflictParams {
  providerId: string;
  startTs: Date;
  endTs: Date;
  now: Date;
  excludeBookingId?: string;
  excludeHoldCustomerId?: string;
}

/**
 * Checks for any active overlapping booking (`confirmed`, `in_progress`, or non-expired `pending` hold)
 * inside an active transaction after acquiring the provider advisory lock.
 */
export async function findConflictingBooking(
  tx: Prisma.TransactionClient,
  params: FindConflictParams
) {
  const { providerId, startTs, endTs, now, excludeBookingId, excludeHoldCustomerId } = params;

  const pendingHoldClause: Prisma.BookingWhereInput = {
    status: 'pending',
    heldUntil: { gt: now },
    ...(excludeHoldCustomerId ? { customerId: { not: excludeHoldCustomerId } } : {}),
  };

  return tx.booking.findFirst({
    where: {
      providerId,
      ...(excludeBookingId ? { id: { not: excludeBookingId } } : {}),
      startTs: { lt: endTs },
      endTs: { gt: startTs },
      OR: [
        { status: { in: ['confirmed', 'in_progress'] } },
        pendingHoldClause,
      ],
    },
  });
}

/**
 * Detects PostgreSQL GiST exclusion constraint violations (SQLSTATE 23P01).
 */
export function isExclusionConflictError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as Record<string, any>;
  return (
    err.code === '23P01' ||
    (typeof err.message === 'string' && err.message.includes('no_overlapping_bookings'))
  );
}
