import { Router, Request, Response } from 'express';
import { requireAuth, requireRole } from '../../middlewares/auth';
import { sendSuccess, sendError } from '../../utils/response';
import { checkAndSendReminders } from './reminders.service';
import { prisma } from '../../config/prisma';

const router = Router();

// Protect all reminder automation endpoints with JWT auth and ADMIN role requirement
router.use(requireAuth, requireRole('ADMIN'));

/**
 * POST /api/v1/reminders/trigger
 * Trigger automated reminder sweep (called by cron job, background worker, or testing)
 */
router.post('/trigger', async (req: Request, res: Response) => {
  try {
    const result = await checkAndSendReminders();
    return sendSuccess(res, result);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to trigger reminders', 500);
  }
});

/**
 * GET /api/v1/reminders/upcoming
 * List upcoming confirmed bookings within the next 48 hours
 */
router.get('/upcoming', async (req: Request, res: Response) => {
  try {
    const now = new Date();
    const in48Hours = new Date(now.getTime() + 48 * 60 * 60 * 1000);

    const upcoming = await prisma.booking.findMany({
      where: {
        status: 'confirmed',
        startTs: {
          gte: now,
          lte: in48Hours,
        },
      },
      include: {
        service: true,
        customer: { select: { id: true, name: true, email: true } },
        provider: {
          select: {
            businessName: true,
            user: { select: { email: true, name: true } },
          },
        },
      },
      orderBy: { startTs: 'asc' },
    });

    return sendSuccess(res, upcoming);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to fetch upcoming reminders', 500);
  }
});

export default router;

