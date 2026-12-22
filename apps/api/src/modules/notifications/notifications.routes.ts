import { Router, Request, Response } from 'express';
import { requireAuth, requireRole } from '../../middlewares/auth';
import { sendSuccess, sendError } from '../../utils/response';
import {
  getUserNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
} from './notifications.service';
import { getEmailHistory } from './email.service';

const router = Router();

/**
 * GET /api/v1/notifications
 * Get user's notifications and unread badge count
 */
router.get('/', requireAuth, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;
    const page = parseInt((req.query.page as string) || '1', 10);
    const limit = parseInt((req.query.limit as string) || '20', 10);

    const result = await getUserNotifications(userId, limit, page);
    return sendSuccess(res, result);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to fetch notifications', 500);
  }
});

/**
 * PATCH /api/v1/notifications/read-all
 * Mark all notifications as read for current user
 */
router.patch('/read-all', requireAuth, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;
    const result = await markAllNotificationsAsRead(userId);
    return sendSuccess(res, { updatedCount: result.count });
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to mark all as read', 500);
  }
});

/**
 * PATCH /api/v1/notifications/:id/read
 * Mark a single notification as read
 */
router.patch('/:id/read', requireAuth, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;
    const notificationId = req.params.id;

    const result = await markNotificationAsRead(notificationId, userId);
    if (result.count === 0) {
      return sendError(res, 'Notification not found or access denied', 404);
    }
    return sendSuccess(res, { success: true });
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to mark notification as read', 500);
  }
});

/**
 * DELETE /api/v1/notifications/:id
 * Delete a notification
 */
router.delete('/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;
    const notificationId = req.params.id;

    await deleteNotification(notificationId, userId);
    return sendSuccess(res, { success: true });
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to delete notification', 500);
  }
});

/**
 * GET /api/v1/notifications/email-preview
 * Review sent emails log for administrative verification
 */
router.get('/email-preview', requireAuth, requireRole('ADMIN'), async (req: Request, res: Response) => {
  try {
    const history = getEmailHistory();
    return sendSuccess(res, history);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to get email history', 500);
  }
});

export default router;

