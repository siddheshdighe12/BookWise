import { prisma } from '../../config/prisma';
import { NotificationType } from '@bookwise/shared';
import { chatNamespace } from '../../index';

export interface CreateNotificationParams {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
}

/**
 * Persists an in-app notification and immediately broadcasts it to the recipient's socket room
 */
export async function createNotification(params: CreateNotificationParams) {
  try {
    const notification = await prisma.notification.create({
      data: {
        userId: params.userId,
        type: params.type as any,
        title: params.title,
        message: params.message,
        link: params.link,
      },
    });

    // Real-time broadcast to user room in /chat namespace
    if (chatNamespace) {
      chatNamespace.to(`user:${params.userId}`).emit('new_notification', notification);
    }

    return notification;
  } catch (error) {
    console.error('[NotificationsService] Error creating notification:', error);
    throw error;
  }
}

/**
 * Get paginated notifications for a user along with the total unread counter
 */
export async function getUserNotifications(userId: string, limit: number = 20, page: number = 1) {
  const skip = (page - 1) * limit;

  const [notifications, unreadCount, totalCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip,
    }),
    prisma.notification.count({
      where: { userId, isRead: false },
    }),
    prisma.notification.count({
      where: { userId },
    }),
  ]);

  return {
    notifications,
    unreadCount,
    totalCount,
    page,
    totalPages: Math.ceil(totalCount / limit),
  };
}

/**
 * Mark a single notification as read
 */
export async function markNotificationAsRead(notificationId: string, userId: string) {
  return prisma.notification.updateMany({
    where: {
      id: notificationId,
      userId,
    },
    data: {
      isRead: true,
    },
  });
}

/**
 * Mark all notifications as read for a user
 */
export async function markAllNotificationsAsRead(userId: string) {
  return prisma.notification.updateMany({
    where: {
      userId,
      isRead: false,
    },
    data: {
      isRead: true,
    },
  });
}

/**
 * Delete a notification
 */
export async function deleteNotification(notificationId: string, userId: string) {
  return prisma.notification.deleteMany({
    where: {
      id: notificationId,
      userId,
    },
  });
}

