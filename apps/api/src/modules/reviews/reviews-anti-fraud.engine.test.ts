import {
  calculateBayesianRating,
  analyzeReviewForFraud,
} from './reviews.engine';
import {
  CreateReviewSchema,
  FlagReviewSchema,
  ResolveReviewFlagSchema,
} from '@bookwise/shared';

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ FAILED: ${message}`);
    process.exit(1);
  }
  console.log(`✅ PASSED: ${message}`);
}

async function runTests() {
  console.log('🧪 Starting Phase 8 Reviews, Anti-Fraud & Bayesian Rating Engine Test Suite...\n');

  // 1. Bayesian Rating Calculation
  // Formula: Score = (v / (v + m)) * R + (m / (v + m)) * C
  // with m = 3, C = 4.5
  // When count = 0 -> score 0
  assert(calculateBayesianRating(0, 0) === 0, 'Zero reviews returns score 0');

  // 1 review of 5.0:
  // Score = (1 / 4) * 5.0 + (3 / 4) * 4.5 = 1.25 + 3.375 = 4.625 -> 4.63
  const score1 = calculateBayesianRating(5.0, 1);
  assert(score1 === 4.63, `1 review of 5★ stabilized near platform mean (expected 4.63, got ${score1})`);

  // 10 reviews of 5.0:
  // Score = (10 / 13) * 5.0 + (3 / 13) * 4.5 = (50 + 13.5) / 13 = 63.5 / 13 = 4.8846 -> 4.88
  const score10 = calculateBayesianRating(5.0, 10);
  assert(score10 === 4.88, `10 reviews of 5★ naturally moves closer to true average (expected 4.88, got ${score10})`);

  // 100 reviews of 4.9:
  // Score = (100 / 103) * 4.9 + (3 / 103) * 4.5 = (490 + 13.5) / 103 = 503.5 / 103 = 4.888 -> 4.89
  const score100 = calculateBayesianRating(4.9, 100);
  assert(score100 === 4.89, `100 reviews of 4.9★ heavily weighted on true performance (got ${score100})`);

  // 2. Anti-Fraud: Self-Review Prevention
  const selfReview = analyzeReviewForFraud('Great service by me!', 'user_123', 'user_123');
  assert(selfReview.isSuspicious, 'Self review detected as suspicious');
  assert(selfReview.flagReason === 'conflict_of_interest', 'Self review classified as conflict_of_interest');

  // 3. Anti-Fraud: Offensive / Profanity Detection
  const offensiveComment = 'The electrician was an absolute chutiya and idiot';
  const offensiveResult = analyzeReviewForFraud(offensiveComment, 'user_cust', 'user_prov');
  assert(offensiveResult.isSuspicious, 'Offensive comment flagged by anti-toxicity filter');
  assert(offensiveResult.flagReason === 'offensive', 'Offensive reason correctly identified');

  const cleanComment = 'Prompt arrival, fixed the switchboard safely and neatly. Very professional!';
  const cleanResult = analyzeReviewForFraud(cleanComment, 'user_cust', 'user_prov');
  assert(!cleanResult.isSuspicious, 'Legitimate customer review passes cleanly');

  // 4. Anti-Fraud: Spam & External Links Detection
  const spamUrlComment = 'Do not book here, visit https://cheap-repairs-scam.com for cheap services';
  const spamResult1 = analyzeReviewForFraud(spamUrlComment, 'user_cust', 'user_prov');
  assert(spamResult1.isSuspicious, 'Review with external URL flagged as spam');
  assert(spamResult1.flagReason === 'spam', 'Spam reason matches');

  const spamPhoneComment = 'Call me on 9876543210 for offline booking directly';
  const spamResult2 = analyzeReviewForFraud(spamPhoneComment, 'user_cust', 'user_prov');
  assert(spamResult2.isSuspicious, 'Review with direct solicitation phone number flagged');
  assert(spamResult2.flagReason === 'spam', 'Phone solicitation classified as spam');

  const spamRepeatChars = 'Awful service aaaaaaaaaaaaaaa';
  const spamResult3 = analyzeReviewForFraud(spamRepeatChars, 'user_cust', 'user_prov');
  assert(spamResult3.isSuspicious, 'Repetitive gibberish characters flagged as spam');

  // 5. Schema Validations
  const validReview = CreateReviewSchema.safeParse({
    bookingId: 'bk_123',
    rating: 5,
    comment: 'Exceptional AC servicing in Andheri West. Arrived within 30 mins.',
    photos: ['https://example.com/ac_clean.jpg'],
  });
  assert(validReview.success, 'Valid review passes CreateReviewSchema');

  const invalidRating = CreateReviewSchema.safeParse({
    bookingId: 'bk_123',
    rating: 6, // Max is 5
    comment: 'Too high rating test',
  });
  assert(!invalidRating.success, 'Rating > 5 is rejected by schema');

  const validFlag = FlagReviewSchema.safeParse({
    reason: 'offensive',
    details: 'Customer used abusive language in feedback.',
  });
  assert(validFlag.success, 'Valid flag passes FlagReviewSchema');

  const validResolution = ResolveReviewFlagSchema.safeParse({
    decision: 'resolved_removed',
    adminNotes: 'Review violates Bookwise marketplace terms of service.',
  });
  assert(validResolution.success, 'Valid flag resolution passes ResolveReviewFlagSchema');

  console.log('\n🎉 ALL REVIEWS, ANTI-FRAUD & BAYESIAN ENGINE TESTS PASSED SUCCESSFULLY!\n');
}

runTests().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});

