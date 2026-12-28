import { Router, Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { requireAuth, requireRole } from '../../middlewares/auth';
import { AppError } from '../../middlewares/errorHandler';
import { isTransientDatabaseError } from '../../config/databaseRecovery';
import { sendSuccess, sendError } from '../../utils/response';
import { ResolveReviewFlagSchema } from '@bookwise/shared';
import {
  getAdminMetrics,
  getFlaggedReviewsList,
  resolveFlagDecision,
  getSystemAuditLogs,
  toggleProviderVerification,
  getDetailedMarketplaceAnalytics,
  getAdminProvidersList,
  getAdminCustomersList,
  toggleCustomerAccountStatus,
  getAdminBookingsList,
  getAdminReviewsList,
  moderateReviewVisibility,
} from './admin.service';
import { prisma } from '../../config/prisma';

const router = Router();

// Protect all admin endpoints with JWT auth and ADMIN role requirement
router.use(requireAuth, requireRole('ADMIN'));

/**
 * GET /api/v1/admin/stats
 * Platform overview KPIs and moderation statistics
 */
router.get('/stats', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const stats = await getAdminMetrics();
    return sendSuccess(res, stats);
  } catch (error) {
    return next(error);
  }
});

/**
 * GET /api/v1/admin/analytics
 * Comprehensive marketplace analytics (GMV, GST, conversion rates, locality demand)
 */
router.get('/analytics', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const analytics = await getDetailedMarketplaceAnalytics();
    return sendSuccess(res, analytics);
  } catch (error) {
    return next(error);
  }
});

/**
 * GET /api/v1/admin/reviews/flagged
 * Moderation queue of flagged reviews
 */
router.get('/reviews/flagged', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const status = (req.query.status as string) || 'all';
    const page = parseInt((req.query.page as string) || '1', 10);
    const limit = parseInt((req.query.limit as string) || '20', 10);

    const result = await getFlaggedReviewsList(status, page, limit);
    return sendSuccess(res, result);
  } catch (error) {
    return next(error);
  }
});

/**
 * POST /api/v1/admin/reviews/:flagId/resolve
 * Resolve a flag with decision: 'resolved_removed' or 'resolved_kept'
 */
function isPrismaOrInfraError(error: any): boolean {
  return (
    error instanceof ZodError ||
    error instanceof AppError ||
    isTransientDatabaseError(error) ||
    error?.name === 'PrismaClientInitializationError' ||
    Boolean(error?.code && ['P2002', 'P2003', 'P2025', '23P01'].includes(error.code))
  );
}

router.post('/reviews/:flagId/resolve', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const flagId = req.params.flagId;
    const { decision, adminNotes } = ResolveReviewFlagSchema.parse(req.body);
    const adminId = req.user!.userId;
    const ipAddress = req.ip || req.socket.remoteAddress;

    const result = await resolveFlagDecision(flagId, adminId, decision, adminNotes, ipAddress);
    return sendSuccess(res, result);
  } catch (error: any) {
    if (isPrismaOrInfraError(error)) return next(error);
    return sendError(res, error.message || 'Failed to resolve flag', 400);
  }
});

/**
 * GET /api/v1/admin/audit-logs
 * Administrative audit trail
 */
router.get('/audit-logs', async (req: Request, res: Response, next) => {
  try {
    const page = parseInt((req.query.page as string) || '1', 10);
    const limit = parseInt((req.query.limit as string) || '30', 10);

    const logs = await getSystemAuditLogs(page, limit);
    return sendSuccess(res, logs);
  } catch (error) {
    return next(error);
  }
});

/**
 * GET /api/v1/admin/providers
 * List providers with verification status for admin management
 */
router.get('/providers', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const search = (req.query.search as string) || '';
    const status = (req.query.status as string) || 'all';
    const page = parseInt((req.query.page as string) || '1', 10);
    const limit = parseInt((req.query.limit as string) || '50', 10);

    const result = await getAdminProvidersList({ search, status, page, limit });
    return sendSuccess(res, result.providers, 200);
  } catch (error) {
    return next(error);
  }
});

/**
 * PATCH /api/v1/admin/providers/:id/verify
 * Approve or reject/revoke provider verification
 */
router.patch('/providers/:id/verify', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const providerId = req.params.id;
    const isVerified = req.body.isVerified === true;
    const reason = typeof req.body.reason === 'string' ? req.body.reason.trim() : undefined;
    const adminId = req.user!.userId;
    const ipAddress = req.ip || req.socket.remoteAddress;

    const result = await toggleProviderVerification(providerId, adminId, isVerified, ipAddress, reason);
    return sendSuccess(res, result);
  } catch (error: any) {
    if (isPrismaOrInfraError(error)) return next(error);
    return sendError(res, error.message || 'Failed to toggle provider verification', 400);
  }
});

/**
 * GET /api/v1/admin/customers
 * List registered customers (excluding sensitive auth fields)
 */
router.get('/customers', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const search = (req.query.search as string) || '';
    const status = (req.query.status as string) || 'all';
    const page = parseInt((req.query.page as string) || '1', 10);
    const limit = parseInt((req.query.limit as string) || '25', 10);

    const result = await getAdminCustomersList({ search, status, page, limit });
    return sendSuccess(res, result);
  } catch (error) {
    return next(error);
  }
});

/**
 * PATCH /api/v1/admin/customers/:id/status
 * Soft-disable or reactivate customer account
 */
router.patch('/customers/:id/status', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const customerId = req.params.id;
    const disabled = req.body.disabled === true;
    const reason = typeof req.body.reason === 'string' ? req.body.reason.trim() : undefined;
    const adminId = req.user!.userId;
    const ipAddress = req.ip || req.socket.remoteAddress;

    const result = await toggleCustomerAccountStatus(customerId, adminId, disabled, reason, ipAddress);
    return sendSuccess(res, result);
  } catch (error: any) {
    if (isPrismaOrInfraError(error)) return next(error);
    return sendError(res, error.message || 'Failed to update customer status', 400);
  }
});

/**
 * GET /api/v1/admin/bookings
 * Read-only booking management view with search and filters
 */
router.get('/bookings', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const search = (req.query.search as string) || '';
    const status = (req.query.status as string) || 'all';
    const customerId = (req.query.customerId as string) || undefined;
    const providerId = (req.query.providerId as string) || undefined;
    const page = parseInt((req.query.page as string) || '1', 10);
    const limit = parseInt((req.query.limit as string) || '25', 10);

    const result = await getAdminBookingsList({
      search,
      status,
      customerId,
      providerId,
      page,
      limit,
    });
    return sendSuccess(res, result);
  } catch (error) {
    return next(error);
  }
});

/**
 * GET /api/v1/admin/reviews
 * Browse all reviews for moderation oversight
 */
router.get('/reviews', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const status = (req.query.status as string) || 'all';
    const page = parseInt((req.query.page as string) || '1', 10);
    const limit = parseInt((req.query.limit as string) || '25', 10);

    const result = await getAdminReviewsList({ status, page, limit });
    return sendSuccess(res, result);
  } catch (error) {
    return next(error);
  }
});

/**
 * PATCH /api/v1/admin/reviews/:id/moderate
 * Hide or restore a review without deleting it
 */
router.patch('/reviews/:id/moderate', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const reviewId = req.params.id;
    const isFlagged = req.body.isFlagged === true;
    const reason = typeof req.body.reason === 'string' ? req.body.reason.trim() : undefined;
    const adminId = req.user!.userId;
    const ipAddress = req.ip || req.socket.remoteAddress;

    const result = await moderateReviewVisibility(reviewId, adminId, isFlagged, reason, ipAddress);
    return sendSuccess(res, result);
  } catch (error: any) {
    if (isPrismaOrInfraError(error)) return next(error);
    return sendError(res, error.message || 'Failed to moderate review', 400);
  }
});

export default router;

