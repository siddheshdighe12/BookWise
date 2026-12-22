import { Namespace, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env';
import { AuthUserPayload } from '../../middlewares/auth';
import {
  sendChatMessage,
  markBookingMessagesAsRead,
  getBookingWithParticipants,
} from './chat.service';

interface AuthenticatedSocket extends Socket {
  user?: AuthUserPayload;
}

export function socketAuthMiddleware(socket: AuthenticatedSocket, next: (err?: Error) => void) {
  try {
    const token =
      socket.handshake.auth?.token ||
      (socket.handshake.headers.authorization?.startsWith('Bearer ')
        ? socket.handshake.headers.authorization.split(' ')[1]
        : null) ||
      socket.handshake.headers.cookie
        ?.split(';')
        .find((c) => c.trim().startsWith('accessToken='))
        ?.split('=')[1];

    if (!token) {
      return next(new Error('Authentication token required'));
    }

    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as AuthUserPayload;
    socket.user = payload;
    return next();
  } catch {
    return next(new Error('Invalid socket authentication token'));
  }
}

export function registerChatSocket(chatNamespace: Namespace) {
  // Authentication middleware
  chatNamespace.use(socketAuthMiddleware);

  chatNamespace.on('connection', (socket: AuthenticatedSocket) => {
    const user = socket.user!;
    console.log(`[ChatSocket] User connected: ${user.email} (${socket.id})`);

    // Join personal user room for direct notifications
    socket.join(`user:${user.userId}`);

    // Join booking room
    socket.on('join_booking', async ({ bookingId }: { bookingId: string }) => {
      try {
        if (!bookingId) return;
        const booking = await getBookingWithParticipants(bookingId);
        if (!booking) return;

        const isAuthorized =
          booking.customerId === user.userId ||
          booking.provider.userId === user.userId ||
          user.role === 'ADMIN';

        if (isAuthorized) {
          socket.join(`booking:${bookingId}`);
          console.log(`[ChatSocket] User ${user.email} joined room booking:${bookingId}`);
        }
      } catch (err) {
        console.error('[ChatSocket] Error joining booking room:', err);
      }
    });

    // Leave booking room
    socket.on('leave_booking', ({ bookingId }: { bookingId: string }) => {
      if (bookingId) {
        socket.leave(`booking:${bookingId}`);
      }
    });

    // Send chat message
    socket.on(
      'send_message',
      async (
        data: { bookingId: string; content: string },
        callback?: (res: { success: boolean; data?: any; error?: string }) => void
      ) => {
        try {
          if (!data.bookingId || !data.content?.trim()) {
            if (callback) callback({ success: false, error: 'Invalid message content' });
            return;
          }

          const message = await sendChatMessage(data.bookingId, user.userId, data.content.trim());

          // Broadcast to everyone in the booking room (both customer and provider)
          chatNamespace.to(`booking:${data.bookingId}`).emit('new_message', message);

          if (callback) callback({ success: true, data: message });
        } catch (err: any) {
          console.error('[ChatSocket] Error sending message:', err);
          if (callback) callback({ success: false, error: err.message || 'Failed to send' });
        }
      }
    );

    // Typing indicator
    socket.on('typing', ({ bookingId, isTyping }: { bookingId: string; isTyping: boolean }) => {
      if (bookingId) {
        socket.to(`booking:${bookingId}`).emit('typing', {
          bookingId,
          userId: user.userId,
          isTyping,
        });
      }
    });

    // Mark messages read
    socket.on('mark_read', async ({ bookingId }: { bookingId: string }) => {
      try {
        if (bookingId) {
          const count = await markBookingMessagesAsRead(bookingId, user.userId);
          if (count > 0) {
            chatNamespace.to(`booking:${bookingId}`).emit('messages_read', {
              bookingId,
              readerId: user.userId,
              count,
            });
          }
        }
      } catch (err) {
        console.error('[ChatSocket] Error marking messages read:', err);
      }
    });

    socket.on('disconnect', () => {
      console.log(`[ChatSocket] User disconnected: ${user.email} (${socket.id})`);
    });
  });
}

