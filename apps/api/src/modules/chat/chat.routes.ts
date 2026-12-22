import { Router, Request, Response } from 'express';
import { requireAuth } from '../../middlewares/auth';
import { sendSuccess, sendError } from '../../utils/response';
import { SendMessageSchema } from '@bookwise/shared';
import {
  getUserConversations,
  getBookingMessages,
  sendChatMessage,
  markBookingMessagesAsRead,
} from './chat.service';
import { chatNamespace } from '../../index';

const router = Router();

/**
 * GET /api/v1/chat/conversations
 * Fetch user's active conversations across all bookings
 */
router.get('/conversations', requireAuth, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;
    const conversations = await getUserConversations(userId);
    return sendSuccess(res, conversations);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to fetch conversations', 500);
  }
});

/**
 * GET /api/v1/chat/:bookingId/messages
 * Get message history for a specific booking
 */
router.get('/:bookingId/messages', requireAuth, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;
    const bookingId = req.params.bookingId;

    const data = await getBookingMessages(bookingId, userId);
    return sendSuccess(res, data);
  } catch (error: any) {
    const status = error.message.includes('denied') ? 403 : 404;
    return sendError(res, error.message || 'Failed to fetch messages', status);
  }
});

/**
 * POST /api/v1/chat/:bookingId/messages
 * Send a chat message (REST fallback for non-websocket clients)
 */
router.post('/:bookingId/messages', requireAuth, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;
    const bookingId = req.params.bookingId;

    const validated = SendMessageSchema.parse({
      bookingId,
      content: req.body.content,
    });

    const message = await sendChatMessage(validated.bookingId, userId, validated.content);

    // Also broadcast to websocket room if namespace is active
    if (chatNamespace) {
      chatNamespace.to(`booking:${bookingId}`).emit('new_message', message);
    }

    return sendSuccess(res, message, 201);
  } catch (error: any) {
    const status = error.message?.includes('authorized') ? 403 : 400;
    return sendError(res, error.message || 'Failed to send message', status);
  }
});

/**
 * PATCH /api/v1/chat/:bookingId/read
 * Mark all incoming messages in a booking as read
 */
router.patch('/:bookingId/read', requireAuth, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;
    const bookingId = req.params.bookingId;

    const count = await markBookingMessagesAsRead(bookingId, userId);

    if (chatNamespace && count > 0) {
      chatNamespace.to(`booking:${bookingId}`).emit('messages_read', {
        bookingId,
        readerId: userId,
        count,
      });
    }

    return sendSuccess(res, { updatedCount: count });
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to mark messages as read', 500);
  }
});

export default router;

