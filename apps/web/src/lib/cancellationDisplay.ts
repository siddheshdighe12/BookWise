export type CancellationActorRole = 'CUSTOMER' | 'PROVIDER' | 'ADMIN';

/**
 * Formats a user-facing cancellation actor label strictly from backend actor metadata.
 */
export function formatCancellationActorLabel(role?: string | null): string | null {
  if (role === 'PROVIDER') return 'Cancelled by Provider';
  if (role === 'CUSTOMER') return 'Cancelled by Customer';
  if (role === 'ADMIN') return 'Cancelled by Admin';
  return null;
}

/**
 * Formats a concise cancellation summary combining backend actor role and reason,
 * never falling back to "Requested by customer".
 */
export function formatCancellationSummary(params: {
  cancelledByRole?: string | null;
  cancelledByName?: string | null;
  cancellationReason?: string | null;
}): string {
  const actorLabel = formatCancellationActorLabel(params.cancelledByRole);
  const reason = params.cancellationReason?.trim();

  if (actorLabel && reason) {
    return `${actorLabel}: ${reason}`;
  }
  if (actorLabel) {
    return actorLabel;
  }
  if (reason) {
    return `Cancelled: ${reason}`;
  }
  return 'Cancelled';
}
