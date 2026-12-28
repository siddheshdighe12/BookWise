import { Router, Request, Response, NextFunction } from 'express';
import { requireAuth, requireRole } from '../../middlewares/auth';
import { sendSuccess } from '../../utils/response';
import { checkAndSendReminders } from './reminders.service';
import { prisma } from '../../config/prisma';

const router = Router();

// Protect all reminder automation endpoints with JWT auth and ADMIN role requirement
router.use(requireAuth, requireRole('ADMIN'));

/**
 * POST /api/v1/reminders/trigger
 * Trigger automated reminder sweep (called by cron job, background worker, or testing)
 */
router.post('/trigger', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await checkAndSendReminders();
    return sendSuccess(res, result);
  } catch (error) {
    return next(error);
  }
});

/**
 * GET /api/v1/reminders/upcoming
 * List upcoming confirmed bookings within the next 48 hours
 */
router.get('/upcoming', async (req: Request, res: Response, next: NextFunction) => {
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
  } catch (error) {
    return next(error);
  }
});

export default router;

