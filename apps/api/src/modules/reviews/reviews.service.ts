import { prisma } from '../../config/prisma';
import { CreateReviewInput, NotificationType, ReviewFlagReason } from '@bookwise/shared';
import { analyzeReviewForFraud, recalculateProviderRating } from './reviews.engine';
import { createNotification } from '../notifications/notifications.service';

/**
 * Creates a verified review for a completed service booking
 */
export async function createBookingReview(input: CreateReviewInput, customerId: string) {
  const booking = await prisma.booking.findUnique({
    where: { id: input.bookingId },
    include: {
      provider: {
        include: { user: true },
      },
      customer: true,
      service: true,
      review: true,
    },
  });

  if (!booking) {
    throw new Error('Booking not found');
  }

  if (booking.customerId !== customerId) {
    throw new Error('Only the customer who booked this appointment can write a review');
  }

  // Only allow reviewing completed or confirmed visits
  if (!['completed', 'confirmed'].includes(booking.status)) {
    throw new Error(`Cannot review a booking that is ${booking.status}. Service must be confirmed or completed.`);
  }

  if (booking.review) {
    throw new Error('A verified review has already been submitted for this booking.');
  }

  // Anti-fraud, self-review, and toxicity analysis
  const fraudAnalysis = analyzeReviewForFraud(
    input.comment,
    customerId,
    booking.provider.userId
  );

  if (fraudAnalysis.isSuspicious && fraudAnalysis.flagReason === 'conflict_of_interest') {
    throw new Error('Prohibited: Service providers cannot submit reviews for their own listings.');
  }

  const isFlagged = !!fraudAnalysis.isSuspicious;
  const flagReason = fraudAnalysis.flagReason || null;

  // Create review
  const review = await prisma.review.create({
    data: {
      bookingId: booking.id,
      customerId,
      providerId: booking.providerId,
      rating: input.rating,
      comment: input.comment,
      photos: input.photos || [],
      isFlagged,
      flagReason,
    },
    include: {
      customer: {
        select: { id: true, name: true, avatarUrl: true },
      },
      provider: {
        select: { id: true, businessName: true },
      },
    },
  });

  // If flagged by automated anti-fraud engine, record a pending flag for admin audit
  if (isFlagged && flagReason) {
    await prisma.reviewFlag.create({
      data: {
        reviewId: review.id,
        reportedByUserId: customerId,
        reason: flagReason as ReviewFlagReason,
        details: `[Automated Anti-Fraud System Flag]: ${fraudAnalysis.details}`,
        status: 'pending',
      },
    });
  }

  // Recalculate provider Bayesian and average rating
  await recalculateProviderRating(prisma, booking.providerId);

  // Notify Provider
  createNotification({
    userId: booking.provider.userId,
    type: NotificationType.REVIEW_RECEIVED,
    title: `New ${input.rating}★ Review Received`,
    message: `${booking.customer.name} reviewed "${booking.service.title}": "${input.comment.slice(0, 60)}..."`,
    link: `/providers/${booking.providerId}`,
  }).catch((err) => console.error('[Notification] Review notification error:', err));

  return review;
}

/**
 * Fetch reviews for a provider with rating distribution statistics
 */
export async function getProviderReviewsList(providerId: string, page = 1, limit = 20) {
  const skip = (page - 1) * limit;

  const [reviews, totalCount, distributionRaw] = await Promise.all([
    prisma.review.findMany({
      where: {
        providerId,
        isFlagged: false,
      },
      include: {
        customer: {
          select: { id: true, name: true, avatarUrl: true },
        },
        booking: {
          select: {
            bookingNumber: true,
            service: { select: { title: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
    prisma.review.count({
      where: {
        providerId,
        isFlagged: false,
      },
    }),
    prisma.review.groupBy({
      by: ['rating'],
      where: {
        providerId,
        isFlagged: false,
      },
      _count: { rating: true },
    }),
  ]);

  const ratingDistribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  distributionRaw.forEach((item) => {
    ratingDistribution[item.rating] = item._count.rating;
  });

  return {
    reviews: reviews.map((r) => ({
      id: r.id,
      bookingId: r.bookingId,
      bookingNumber: r.booking.bookingNumber,
      serviceTitle: r.booking.service.title,
      customerId: r.customerId,
      customerName: r.customer.name,
      customerAvatarUrl: r.customer.avatarUrl,
      providerId: r.providerId,
      rating: r.rating,
      comment: r.comment,
      photos: r.photos,
      isFlagged: r.isFlagged,
      providerReply: r.providerReply,
      replyCreatedAt: r.replyCreatedAt?.toISOString() || null,
      createdAt: r.createdAt.toISOString(),
    })),
    totalCount,
    ratingDistribution,
    page,
    totalPages: Math.ceil(totalCount / limit),
  };
}

/**
 * Provider submits an official public response to a verified review
 */
export async function addProviderReviewReply(
  reviewId: string,
  providerUserId: string,
  replyText: string
) {
  const review = await prisma.review.findUnique({
    where: { id: reviewId },
    include: {
      provider: true,
      customer: true,
    },
  });

  if (!review) {
    throw new Error('Review not found');
  }

  if (review.provider.userId !== providerUserId) {
    throw new Error('Forbidden: Only the reviewed provider can post an official reply.');
  }

  if (review.providerReply) {
    throw new Error('An official reply has already been posted for this review.');
  }

  const updatedReview = await prisma.review.update({
    where: { id: reviewId },
    data: {
      providerReply: replyText,
      replyCreatedAt: new Date(),
    },
  });

  // Notify customer of provider's reply
  createNotification({
    userId: review.customerId,
    type: NotificationType.SYSTEM,
    title: 'Provider Replied to Your Review',
    message: `${review.provider.businessName} responded: "${replyText.slice(0, 60)}..."`,
    link: `/providers/${review.providerId}`,
  }).catch((err) => console.error('[Notification] Review reply error:', err));

  return updatedReview;
}

/**
 * Report/Flag a review for administrative moderation
 */
export async function flagReviewForModeration(
  reviewId: string,
  reportedByUserId: string,
  reason: ReviewFlagReason,
  details?: string
) {
  const review = await prisma.review.findUnique({
    where: { id: reviewId },
  });

  if (!review) {
    throw new Error('Review not found');
  }

  const flag = await prisma.reviewFlag.create({
    data: {
      reviewId,
      reportedByUserId,
      reason,
      details,
      status: 'pending',
    },
  });

  // Mark review as flagged for review
  await prisma.review.update({
    where: { id: reviewId },
    data: {
      isFlagged: true,
      flagReason: reason,
    },
  });

  // Recalculate provider rating with flagged review excluded
  await recalculateProviderRating(prisma, review.providerId);

  return flag;
}

/**
 * Formats customer display name cleanly for public testimonials without exposing email/phone.
 */
function formatCustomerPublicName(rawName?: string | null): string {
  const cleaned = (rawName || '').trim();
  if (!cleaned) return 'BookWise Customer';
  return cleaned;
}

/**
 * Public: Fetch genuine verified customer reviews tied to completed bookings only.
 */
export async function getFeaturedReviews(limit = 6) {
  const boundedLimit = Math.min(12, Math.max(1, Math.floor(Number(limit) || 6)));

  const rows = await prisma.review.findMany({
    where: {
      isFlagged: false,
      booking: {
        status: 'completed',
      },
      provider: {
        isVerified: true,
      },
    },
    include: {
      customer: {
        select: { id: true, name: true },
      },
      provider: {
        select: { id: true, businessName: true, city: true, isVerified: true },
      },
      booking: {
        select: {
          id: true,
          customerId: true,
          status: true,
          service: { select: { title: true } },
        },
      },
    },
    orderBy: [{ createdAt: 'desc' }, { rating: 'desc' }],
    take: boundedLimit,
  });

  // Strict defensive verification before emitting public verified badge
  const eligible = rows.filter(
    (r) =>
      !r.isFlagged &&
      r.booking &&
      r.booking.status === 'completed' &&
      r.booking.customerId === r.customerId &&
      r.provider?.isVerified === true
  );

  return {
    reviews: eligible.map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      customerName: formatCustomerPublicName(r.customer?.name),
      locality: r.provider?.city || 'Mumbai',
      serviceTitle: r.booking?.service?.title || 'Local Service',
      providerId: r.provider.id,
      providerBusinessName: r.provider.businessName,
      isVerifiedVisit: true,
      createdAt: r.createdAt.toISOString(),
    })),
    total: eligible.length,
  };
}

