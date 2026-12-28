import { Router, Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { requireAuth } from '../../middlewares/auth';
import { AppError } from '../../middlewares/errorHandler';
import { isTransientDatabaseError } from '../../config/databaseRecovery';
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

function shouldForwardError(error: any): boolean {
  return (
    error instanceof ZodError ||
    error instanceof AppError ||
    isTransientDatabaseError(error) ||
    error?.name === 'PrismaClientInitializationError' ||
    Boolean(error?.code && ['P2002', 'P2003', 'P2025', '23P01'].includes(error.code))
  );
}

/**
 * GET /api/v1/chat/conversations
 * Fetch user's active conversations across all bookings
 */
router.get('/conversations', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.userId;
    const conversations = await getUserConversations(userId);
    return sendSuccess(res, conversations);
  } catch (error) {
    return next(error);
  }
});

/**
 * GET /api/v1/chat/:bookingId/messages
 * Get message history for a specific booking
 */
router.get('/:bookingId/messages', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.userId;
    const bookingId = req.params.bookingId;

    const data = await getBookingMessages(bookingId, userId);
    return sendSuccess(res, data);
  } catch (error: any) {
    if (shouldForwardError(error)) return next(error);
    const msg = String(error?.message || '');
    if (msg.toLowerCase().includes('denied') || msg.toLowerCase().includes('authorized')) {
      return sendError(res, msg, 403, 'FORBIDDEN');
    }
    if (msg.toLowerCase().includes('not found')) {
      return sendError(res, msg, 404, 'NOT_FOUND');
    }
    return next(error);
  }
});

/**
 * POST /api/v1/chat/:bookingId/messages
 * Send a chat message (REST fallback for non-websocket clients)
 */
router.post('/:bookingId/messages', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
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
    if (shouldForwardError(error)) return next(error);
    const msg = String(error?.message || '');
    if (msg.toLowerCase().includes('authorized') || msg.toLowerCase().includes('denied')) {
      return sendError(res, msg, 403, 'FORBIDDEN');
    }
    if (msg.toLowerCase().includes('not found')) {
      return sendError(res, msg, 404, 'NOT_FOUND');
    }
    if (msg.toLowerCase().includes('cannot send') || msg.toLowerCase().includes('cancelled')) {
      return sendError(res, msg, 400, 'BAD_REQUEST');
    }
    return next(error);
  }
});

/**
 * PATCH /api/v1/chat/:bookingId/read
 * Mark all incoming messages in a booking as read
 */
router.patch('/:bookingId/read', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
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
  } catch (error) {
    return next(error);
  }
});

export default router;

