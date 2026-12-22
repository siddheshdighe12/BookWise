import { prisma } from '../../config/prisma';
import { NotificationType } from '@bookwise/shared';
import type { CreateNotificationParams } from '../notifications/notifications.service';

export type CancellationActorRole = 'CUSTOMER' | 'PROVIDER' | 'ADMIN';

export interface CancellationActorResolution {
  isAuthorized: boolean;
  actorRole?: CancellationActorRole;
  actorName?: string;
}

/**
 * Resolves the cancellation actor strictly from authenticated backend identity and booking relations.
 * Never trusts client-supplied roles or actor identifiers.
 */
export function resolveCancellationActor(params: {
  userId: string;
  userRole: string;
  booking: {
    customerId: string;
    customer?: { name?: string | null } | null;
    provider: {
      userId: string;
      businessName?: string | null;
      user?: { name?: string | null } | null;
    };
  };
}): CancellationActorResolution {
  const { userId, userRole, booking } = params;

  if (userRole === 'ADMIN') {
    return {
      isAuthorized: true,
      actorRole: 'ADMIN',
      actorName: 'Administrator',
    };
  }

  const isBookingCustomer = booking.customerId === userId;
  const isBookingProvider = booking.provider.userId === userId;

  if (!isBookingCustomer && !isBookingProvider) {
    return { isAuthorized: false };
  }

  if (isBookingProvider && (userRole === 'PROVIDER' || !isBookingCustomer)) {
    return {
      isAuthorized: true,
      actorRole: 'PROVIDER',
      actorName: booking.provider.businessName || booking.provider.user?.name || 'Provider',
    };
  }

  return {
    isAuthorized: true,
    actorRole: 'CUSTOMER',
    actorName: booking.customer?.name || 'Customer',
  };
}

/**
 * Builds role-accurate notifications for booking cancellation without notifying the wrong actor.
 */
export function buildCancellationNotifications(params: {
  actorRole: CancellationActorRole;
  actorName: string;
  bookingId: string;
  bookingNumber: string;
  serviceTitle: string;
  customerId: string;
  customerName: string;
  providerUserId: string;
  providerName: string;
  reason: string;
}): CreateNotificationParams[] {
  const {
    actorRole,
    bookingId,
    bookingNumber,
    serviceTitle,
    customerId,
    customerName,
    providerUserId,
    providerName,
    reason,
  } = params;

  const link = `/bookings/${bookingId}`;
  const cleanReason = reason.trim();

  if (actorRole === 'CUSTOMER') {
    const notifications: CreateNotificationParams[] = [
      {
        userId: customerId,
        type: NotificationType.BOOKING_CANCELLED,
        title: 'Booking Cancelled',
        message: `Your booking #${bookingNumber} has been cancelled successfully.`,
        link,
      },
    ];

    if (providerUserId && providerUserId !== customerId) {
      notifications.push({
        userId: providerUserId,
        type: NotificationType.BOOKING_CANCELLED,
        title: 'Booking Cancelled by Customer',
        message: `${customerName} cancelled booking #${bookingNumber}.`,
        link,
      });
    }

    return notifications;
  }

  if (actorRole === 'PROVIDER') {
    const notifications: CreateNotificationParams[] = [
      {
        userId: providerUserId,
        type: NotificationType.BOOKING_CANCELLED,
        title: 'Booking Cancellation Confirmed',
        message: `Booking #${bookingNumber} has been cancelled successfully.`,
        link,
      },
    ];

    if (customerId && customerId !== providerUserId) {
      notifications.push({
        userId: customerId,
        type: NotificationType.BOOKING_CANCELLED,
        title: 'Booking Cancelled by Provider',
        message: `${providerName} cancelled booking #${bookingNumber}. Reason: ${cleanReason}.`,
        link,
      });
    }

    return notifications;
  }

  // ADMIN actor notifies both affected participants clearly
  const adminMessage = `Booking #${bookingNumber} (${serviceTitle}) was cancelled by an administrator. Reason: ${cleanReason}.`;
  const notifications: CreateNotificationParams[] = [
    {
      userId: customerId,
      type: NotificationType.BOOKING_CANCELLED,
      title: 'Booking Cancelled by Administrator',
      message: adminMessage,
      link,
    },
  ];

  if (providerUserId && providerUserId !== customerId) {
    notifications.push({
      userId: providerUserId,
      type: NotificationType.BOOKING_CANCELLED,
      title: 'Booking Cancelled by Administrator',
      message: adminMessage,
      link,
    });
  }

  return notifications;
}

/**
 * Attaches backend-verified cancellation actor metadata (`cancelledByRole`, `cancelledByName`)
 * from `AuditLog` (`BOOKING_CANCELLED`) to cancelled bookings without assuming customer ownership.
 */
export async function attachCancellationActors<T extends { id: string; status: string }>(
  bookings: T[]
): Promise<Array<T & { cancelledByRole: CancellationActorRole | null; cancelledByName: string | null }>> {
  const cancelledIds = bookings.filter((b) => b.status === 'cancelled').map((b) => b.id);
  const actorMap = new Map<string, { role: CancellationActorRole | null; name: string | null }>();

  if (cancelledIds.length > 0 && typeof prisma.auditLog?.findMany === 'function') {
    try {
      const logs = await prisma.auditLog.findMany({
        where: {
          action: 'BOOKING_CANCELLED',
          entityType: 'Booking',
          entityId: { in: cancelledIds },
        },
        orderBy: { createdAt: 'desc' },
      });

      for (const log of logs) {
        if (!log.entityId || actorMap.has(log.entityId)) continue;
        const details = (log.details || {}) as Record<string, unknown>;
        const role = details.cancelledByRole;
        if (role === 'CUSTOMER' || role === 'PROVIDER' || role === 'ADMIN') {
          actorMap.set(log.entityId, {
            role,
            name: typeof details.cancelledByName === 'string' ? details.cancelledByName : null,
          });
        }
      }
    } catch (err) {
      console.error('[CancellationAudit] Failed to load cancellation actor logs:', err);
    }
  }

  return bookings.map((b) => {
    const meta = actorMap.get(b.id);
    return {
      ...b,
      cancelledByRole: meta?.role ?? null,
      cancelledByName: meta?.name ?? null,
    };
  });
}

/**
 * Formats a user-facing cancellation actor label from backend role metadata.
 */
export function getCancellationActorLabel(role?: string | null): string | null {
  if (role === 'PROVIDER') return 'Cancelled by Provider';
  if (role === 'CUSTOMER') return 'Cancelled by Customer';
  if (role === 'ADMIN') return 'Cancelled by Admin';
  return null;
}
