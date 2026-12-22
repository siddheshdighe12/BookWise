import { prisma } from '../../config/prisma';
import { NotificationType } from '@bookwise/shared';
import { createNotification } from '../notifications/notifications.service';
import { sendNewMessageEmail } from '../notifications/email.service';

/**
 * Validate that a user is an authorized participant in a booking (either customer or provider)
 */
export async function getBookingWithParticipants(bookingId: string) {
  return prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      customer: true,
      provider: {
        include: {
          user: true,
        },
      },
      service: true,
    },
  });
}

/**
 * Fetch all conversations (booking chat threads) for a user
 */
export async function getUserConversations(userId: string) {
  // Find bookings where user is customer or provider
  const bookings = await prisma.booking.findMany({
    where: {
      OR: [
        { customerId: userId },
        { provider: { userId } },
      ],
      // Exclude expired or rejected bookings without messages
      status: { notIn: ['expired'] },
    },
    include: {
      customer: true,
      provider: {
        include: {
          user: true,
        },
      },
      service: true,
      messages: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        include: {
          sender: {
            select: { id: true, name: true, role: true },
          },
        },
      },
    },
    orderBy: { updatedAt: 'desc' },
  });

  // Calculate unread count for each booking
  const conversations = await Promise.all(
    bookings.map(async (b) => {
      const isCustomer = b.customerId === userId;
      const otherUser = isCustomer
        ? {
            id: b.provider.user.id,
            name: b.provider.businessName || b.provider.user.name,
            role: 'PROVIDER',
            avatarUrl: b.provider.user.avatarUrl,
            businessName: b.provider.businessName,
          }
        : {
            id: b.customer.id,
            name: b.customer.name,
            role: 'CUSTOMER',
            avatarUrl: b.customer.avatarUrl,
          };

      const unreadCount = await prisma.message.count({
        where: {
          bookingId: b.id,
          receiverId: userId,
          isRead: false,
        },
      });

      const lastMsg = b.messages[0];

      return {
        bookingId: b.id,
        bookingNumber: b.bookingNumber,
        serviceTitle: b.service.title,
        otherUser,
        lastMessage: lastMsg
          ? {
              id: lastMsg.id,
              bookingId: lastMsg.bookingId,
              senderId: lastMsg.senderId,
              senderName: lastMsg.sender.name,
              senderRole: lastMsg.sender.role,
              receiverId: lastMsg.receiverId,
              content: lastMsg.content,
              isRead: lastMsg.isRead,
              readAt: lastMsg.readAt?.toISOString() || null,
              createdAt: lastMsg.createdAt.toISOString(),
            }
          : null,
        unreadCount,
        bookingStatus: b.status,
        startTs: b.startTs.toISOString(),
        endTs: b.endTs.toISOString(),
      };
    })
  );

  return conversations;
}

/**
 * Fetch messages for a specific booking thread
 */
export async function getBookingMessages(bookingId: string, userId: string) {
  const booking = await getBookingWithParticipants(bookingId);
  if (!booking) {
    throw new Error('Booking not found');
  }

  const isCustomer = booking.customerId === userId;
  const isProvider = booking.provider.userId === userId;

  if (!isCustomer && !isProvider) {
    throw new Error('Access denied to this booking conversation');
  }

  const messages = await prisma.message.findMany({
    where: { bookingId },
    include: {
      sender: {
        select: {
          id: true,
          name: true,
          role: true,
          avatarUrl: true,
        },
      },
    },
    orderBy: { createdAt: 'asc' },
  });

  return {
    booking: {
      id: booking.id,
      bookingNumber: booking.bookingNumber,
      serviceTitle: booking.service.title,
      status: booking.status,
      startTs: booking.startTs,
      endTs: booking.endTs,
      customer: {
        id: booking.customer.id,
        name: booking.customer.name,
        avatarUrl: booking.customer.avatarUrl,
      },
      provider: {
        id: booking.provider.user.id,
        name: booking.provider.businessName || booking.provider.user.name,
        businessName: booking.provider.businessName,
        avatarUrl: booking.provider.user.avatarUrl,
      },
    },
    messages: messages.map((m) => ({
      id: m.id,
      bookingId: m.bookingId,
      senderId: m.senderId,
      senderName: m.sender.name,
      senderRole: m.sender.role,
      receiverId: m.receiverId,
      content: m.content,
      isRead: m.isRead,
      readAt: m.readAt?.toISOString() || null,
      createdAt: m.createdAt.toISOString(),
    })),
  };
}

/**
 * Save and broadcast a new chat message
 */
export async function sendChatMessage(bookingId: string, senderId: string, content: string) {
  const booking = await getBookingWithParticipants(bookingId);
  if (!booking) {
    throw new Error('Booking not found');
  }

  const isCustomer = booking.customerId === senderId;
  const isProvider = booking.provider.userId === senderId;

  if (!isCustomer && !isProvider) {
    throw new Error('You are not authorized to send messages in this booking');
  }

  const receiverId = isCustomer ? booking.provider.userId : booking.customerId;
  const receiverUser = isCustomer ? booking.provider.user : booking.customer;
  const senderDisplayName = isCustomer
    ? booking.customer.name || 'Customer'
    : booking.provider.businessName || booking.provider.user.name || 'Provider';

  // Persist message
  const message = await prisma.message.create({
    data: {
      bookingId,
      senderId,
      receiverId,
      content,
      isRead: false,
    },
    include: {
      sender: {
        select: {
          id: true,
          name: true,
          role: true,
          avatarUrl: true,
        },
      },
    },
  });

  // Never notify the sender for their own outgoing message
  if (receiverId && receiverId !== senderId) {
    // Create in-app notification strictly for the recipient
    await createNotification({
      userId: receiverId,
      type: NotificationType.NEW_MESSAGE,
      title: `New message from ${senderDisplayName}`,
      message: content.length > 80 ? `${content.substring(0, 77)}...` : content,
      link: `/messages?bookingId=${bookingId}`,
    });

    // Send email alert strictly to the recipient
    sendNewMessageEmail({
      toEmail: receiverUser.email,
      recipientName: receiverUser.name,
      senderName: senderDisplayName,
      bookingNumber: booking.bookingNumber,
      messageSnippet: content,
      bookingId,
    }).catch((err) => console.error('[sendNewMessageEmail] Failed to send email alert:', err));
  }

  return {
    id: message.id,
    bookingId: message.bookingId,
    senderId: message.senderId,
    senderName: message.sender.name,
    senderRole: message.sender.role,
    receiverId: message.receiverId,
    content: message.content,
    isRead: message.isRead,
    readAt: null,
    createdAt: message.createdAt.toISOString(),
  };
}

/**
 * Mark messages in a booking as read
 */
export async function markBookingMessagesAsRead(bookingId: string, userId: string) {
  const result = await prisma.message.updateMany({
    where: {
      bookingId,
      receiverId: userId,
      isRead: false,
    },
    data: {
      isRead: true,
      readAt: new Date(),
    },
  });

  return result.count;
}

