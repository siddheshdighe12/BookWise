import { Router, Request, Response, NextFunction } from 'express';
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
router.get('/', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.userId;
    const page = parseInt((req.query.page as string) || '1', 10);
    const limit = parseInt((req.query.limit as string) || '20', 10);

    const result = await getUserNotifications(userId, limit, page);
    return sendSuccess(res, result);
  } catch (error) {
    return next(error);
  }
});

/**
 * PATCH /api/v1/notifications/read-all
 * Mark all notifications as read for current user
 */
router.patch('/read-all', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.userId;
    const result = await markAllNotificationsAsRead(userId);
    return sendSuccess(res, { updatedCount: result.count });
  } catch (error) {
    return next(error);
  }
});

/**
 * PATCH /api/v1/notifications/:id/read
 * Mark a single notification as read
 */
router.patch('/:id/read', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.userId;
    const notificationId = req.params.id;

    const result = await markNotificationAsRead(notificationId, userId);
    if (result.count === 0) {
      return sendError(res, 'Notification not found or access denied', 404, 'NOT_FOUND');
    }
    return sendSuccess(res, { success: true });
  } catch (error) {
    return next(error);
  }
});

/**
 * DELETE /api/v1/notifications/:id
 * Delete a notification
 */
router.delete('/:id', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.userId;
    const notificationId = req.params.id;

    await deleteNotification(notificationId, userId);
    return sendSuccess(res, { success: true });
  } catch (error) {
    return next(error);
  }
});

/**
 * GET /api/v1/notifications/email-preview
 * Review sent emails log for administrative verification
 */
router.get('/email-preview', requireAuth, requireRole('ADMIN'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const history = getEmailHistory();
    return sendSuccess(res, history);
  } catch (error) {
    return next(error);
  }
});

export default router;

