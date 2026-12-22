/**
 * Bookwise Review & Anti-Fraud Calculation Engine
 * 1. Bayesian weighted average ranking
 * 2. Self-review prevention
 * 3. Profanity, abusive language, and spam URL detection
 * 4. Provider rating reconciliation
 */

const CONFIDENCE_THRESHOLD = 3; // 'm' - minimum reviews before full weight
const PLATFORM_PRIOR_MEAN = 4.5; // 'C' - platform average expectation

/**
 * Calculates Bayesian weighted average rating
 * Formula: Score = (v / (v + m)) * R + (m / (v + m)) * C
 */
export function calculateBayesianRating(
  ratingAverage: number,
  ratingCount: number,
  platformMean: number = PLATFORM_PRIOR_MEAN,
  confidenceThreshold: number = CONFIDENCE_THRESHOLD
): number {
  if (ratingCount === 0) {
    return 0;
  }
  const v = ratingCount;
  const m = confidenceThreshold;
  const R = ratingAverage;
  const C = platformMean;

  const score = (v / (v + m)) * R + (m / (v + m)) * C;
  return Math.round(score * 100) / 100;
}

// Banned offensive and abusive keywords (English + Hinglish context)
const OFFENSIVE_PATTERNS = [
  /\bchutiya\b/i,
  /\bmadarchod\b/i,
  /\bbhosdike\b/i,
  /\bharami\b/i,
  /\bgandu\b/i,
  /\bkamina\b/i,
  /\bchor\b/i,
  /\bbastard\b/i,
  /\basshole\b/i,
  /\bfuck\b/i,
  /\bbitch\b/i,
  /\bidiot\b/i,
  /\bscam\s*artist\b/i,
];

// Spam indicators: phone numbers, external promotional URLs, telegram/whatsapp links
const SPAM_PATTERNS = [
  /https?:\/\/[^\s]+/i,
  /wa\.me\//i,
  /t\.me\//i,
  /\b\d{10}\b/, // Standalone 10-digit phone number
  /(.)\1{6,}/,  // Character repetition: e.g. "aaaaaaa"
];

export interface AntiFraudAnalysisResult {
  isSuspicious: boolean;
  flagReason?: 'spam' | 'offensive' | 'fraudulent' | 'conflict_of_interest';
  details?: string;
}

/**
 * Performs anti-fraud, toxicity, and spam analysis on review content
 */
export function analyzeReviewForFraud(
  comment: string,
  customerId: string,
  providerUserId: string
): AntiFraudAnalysisResult {
  // 1. Conflict of Interest: Self-review check
  if (customerId === providerUserId) {
    return {
      isSuspicious: true,
      flagReason: 'conflict_of_interest',
      details: 'Provider attempted to review their own service listing.',
    };
  }

  // 2. Abusive / Offensive language check
  for (const pattern of OFFENSIVE_PATTERNS) {
    if (pattern.test(comment)) {
      return {
        isSuspicious: true,
        flagReason: 'offensive',
        details: 'Review contains prohibited abusive or offensive language.',
      };
    }
  }

  // 3. Spam / External advertising link check
  for (const pattern of SPAM_PATTERNS) {
    if (pattern.test(comment)) {
      return {
        isSuspicious: true,
        flagReason: 'spam',
        details: 'Review contains promotional links, spam phone numbers, or repetitive characters.',
      };
    }
  }

  return { isSuspicious: false };
}

/**
 * Recalculates and updates a provider's arithmetic average and Bayesian score
 */
export async function recalculateProviderRating(prisma: any, providerId: string) {
  // Only consider reviews that are not flagged as removed or abusive
  const reviews = await prisma.review.findMany({
    where: {
      providerId,
      isFlagged: false,
    },
    select: { rating: true },
  });

  const ratingCount = reviews.length;
  let ratingAverage = 0;

  if (ratingCount > 0) {
    const totalSum = reviews.reduce((sum: number, r: { rating: number }) => sum + r.rating, 0);
    ratingAverage = Math.round((totalSum / ratingCount) * 10) / 10;
  }

  const bayesianRating = calculateBayesianRating(ratingAverage, ratingCount);

  const updatedProvider = await prisma.provider.update({
    where: { id: providerId },
    data: {
      ratingCount,
      ratingAverage,
      bayesianRating,
    },
    select: {
      id: true,
      ratingCount: true,
      ratingAverage: true,
      bayesianRating: true,
    },
  });

  return updatedProvider;
}

