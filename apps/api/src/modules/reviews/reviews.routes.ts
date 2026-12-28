import { Router, Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { requireAuth, requireRole } from '../../middlewares/auth';
import { AppError } from '../../middlewares/errorHandler';
import { isTransientDatabaseError } from '../../config/databaseRecovery';
import { sendSuccess, sendError } from '../../utils/response';
import {
  CreateReviewSchema,
  ProviderReplySchema,
  FlagReviewSchema,
} from '@bookwise/shared';
import {
  createBookingReview,
  getProviderReviewsList,
  getFeaturedReviews,
  addProviderReviewReply,
  flagReviewForModeration,
} from './reviews.service';

const router = Router();

function shouldForwardReviewError(error: any): boolean {
  return (
    error instanceof ZodError ||
    error instanceof AppError ||
    isTransientDatabaseError(error) ||
    error?.name === 'PrismaClientInitializationError' ||
    Boolean(error?.code && ['P2002', 'P2003', 'P2025', '23P01'].includes(error.code))
  );
}

/**
 * POST /api/v1/reviews
 * Customer submits a verified review for a service booking
 */
router.post('/', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const input = CreateReviewSchema.parse(req.body);
    const customerId = req.user!.userId;

    const review = await createBookingReview(input, customerId);
    return sendSuccess(res, review, 201);
  } catch (error: any) {
    if (shouldForwardReviewError(error)) return next(error);
    const msg = String(error?.message || '');
    if (msg.includes('Forbidden') || msg.includes('Prohibited') || msg.includes('Only the customer')) {
      return sendError(res, msg, 403, 'FORBIDDEN');
    }
    if (msg.includes('not found')) {
      return sendError(res, msg, 404, 'NOT_FOUND');
    }
    if (msg.includes('Cannot review') || msg.includes('already been submitted')) {
      return sendError(res, msg, 400, 'BAD_REQUEST');
    }
    return next(error);
  }
});

/**
 * GET /api/v1/reviews/featured
 * Public endpoint returning eligible verified reviews from completed bookings
 */
router.get('/featured', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const limit = parseInt((req.query.limit as string) || '6', 10);
    const result = await getFeaturedReviews(limit);
    return sendSuccess(res, result);
  } catch (error) {
    return next(error);
  }
});

/**
 * GET /api/v1/reviews/provider/:providerId
 * Public endpoint to view a provider's verified reviews & ratings breakdown
 */
router.get('/provider/:providerId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const providerId = req.params.providerId;
    const page = parseInt((req.query.page as string) || '1', 10);
    const limit = parseInt((req.query.limit as string) || '20', 10);

    const result = await getProviderReviewsList(providerId, page, limit);
    return sendSuccess(res, result);
  } catch (error) {
    return next(error);
  }
});

/**
 * POST /api/v1/reviews/:id/reply
 * Provider publishes an official public response to a customer review
 */
router.post('/:id/reply', requireAuth, requireRole('PROVIDER'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const reviewId = req.params.id;
    const { reply } = ProviderReplySchema.parse(req.body);
    const providerUserId = req.user!.userId;

    const updated = await addProviderReviewReply(reviewId, providerUserId, reply);
    return sendSuccess(res, updated);
  } catch (error: any) {
    if (shouldForwardReviewError(error)) return next(error);
    const msg = String(error?.message || '');
    if (msg.includes('Forbidden') || msg.includes('Only')) {
      return sendError(res, msg, 403, 'FORBIDDEN');
    }
    if (msg.includes('not found')) {
      return sendError(res, msg, 404, 'NOT_FOUND');
    }
    return sendError(res, msg || 'Failed to add reply', 400);
  }
});

/**
 * POST /api/v1/reviews/:id/flag
 * Report/flag a review for administrative moderation
 */
router.post('/:id/flag', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const reviewId = req.params.id;
    const { reason, details } = FlagReviewSchema.parse(req.body);
    const userId = req.user!.userId;

    const flag = await flagReviewForModeration(reviewId, userId, reason, details);
    return sendSuccess(res, flag, 201);
  } catch (error: any) {
    if (shouldForwardReviewError(error)) return next(error);
    const msg = String(error?.message || '');
    if (msg.includes('not found')) {
      return sendError(res, msg, 404, 'NOT_FOUND');
    }
    if (msg.includes('already flagged')) {
      return sendError(res, msg, 409, 'CONFLICT');
    }
    return sendError(res, msg || 'Failed to flag review', 400);
  }
});

export default router;

