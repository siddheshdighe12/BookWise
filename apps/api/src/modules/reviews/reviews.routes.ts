import { Router, Request, Response, NextFunction } from 'express';
import { requireAuth, requireRole } from '../../middlewares/auth';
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

/**
 * POST /api/v1/reviews
 * Customer submits a verified review for a service booking
 */
router.post('/', requireAuth, async (req: Request, res: Response) => {
  try {
    const input = CreateReviewSchema.parse(req.body);
    const customerId = req.user!.userId;

    const review = await createBookingReview(input, customerId);
    return sendSuccess(res, review, 201);
  } catch (error: any) {
    const status =
      error.message?.includes('Forbidden') || error.message?.includes('Prohibited')
        ? 403
        : error.message?.includes('not found')
        ? 404
        : 400;
    return sendError(res, error.message || 'Failed to submit review', status);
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
router.get('/provider/:providerId', async (req: Request, res: Response) => {
  try {
    const providerId = req.params.providerId;
    const page = parseInt((req.query.page as string) || '1', 10);
    const limit = parseInt((req.query.limit as string) || '20', 10);

    const result = await getProviderReviewsList(providerId, page, limit);
    return sendSuccess(res, result);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to fetch reviews', 500);
  }
});

/**
 * POST /api/v1/reviews/:id/reply
 * Provider publishes an official public response to a customer review
 */
router.post('/:id/reply', requireAuth, requireRole('PROVIDER'), async (req: Request, res: Response) => {
  try {
    const reviewId = req.params.id;
    const { reply } = ProviderReplySchema.parse(req.body);
    const providerUserId = req.user!.userId;

    const updated = await addProviderReviewReply(reviewId, providerUserId, reply);
    return sendSuccess(res, updated);
  } catch (error: any) {
    const status = error.message?.includes('Forbidden') ? 403 : 400;
    return sendError(res, error.message || 'Failed to add reply', status);
  }
});

/**
 * POST /api/v1/reviews/:id/flag
 * Report/flag a review for administrative moderation
 */
router.post('/:id/flag', requireAuth, async (req: Request, res: Response) => {
  try {
    const reviewId = req.params.id;
    const { reason, details } = FlagReviewSchema.parse(req.body);
    const userId = req.user!.userId;

    const flag = await flagReviewForModeration(reviewId, userId, reason, details);
    return sendSuccess(res, flag, 201);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to flag review', 400);
  }
});

export default router;

