/**
 * Unit Test Suite for Bookwise Analytics Engine
 * Validates financial calculations, 18% GST (CGST + SGST), conversion rates,
 * Mumbai locality demand distribution, and moderation performance metrics.
 */

import {
  calculateFinancialMetrics,
  calculateConversionMetrics,
  calculateLocalityDemand,
  calculateModerationPerformance,
  BookingRevenueRecord,
} from './analytics.engine';

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ FAILED: ${message}`);
    process.exit(1);
  }
  console.log(`✅ PASSED: ${message}`);
}

function runAnalyticsTestSuite() {
  console.log('🧪 Starting Phase 10 Analytics Engine Test Suite...\n');

  // Test 1: Financial & GST calculations
  const mockBookings: BookingRevenueRecord[] = [
    { id: 'b1', totalAmount: 1180, status: 'completed', createdAt: '2026-10-01' },
    { id: 'b2', totalAmount: 590, status: 'completed', createdAt: '2026-10-02' },
    { id: 'b3', totalAmount: 354, status: 'confirmed', createdAt: '2026-10-03' },
    { id: 'b4', totalAmount: 500, status: 'cancelled', createdAt: '2026-10-04' },
  ];

  const fin = calculateFinancialMetrics(mockBookings, 0.10);

  // Completed GMV should be 1180 + 590 = 1770
  assert(fin.completedGmv === 1770, `Completed GMV matches expected 1770 (got ${fin.completedGmv})`);

  // Net base amount on 1770 with 18% inclusive GST = 1770 / 1.18 = 1500
  assert(fin.netBaseAmount === 1500, `Net base amount is 1500 (got ${fin.netBaseAmount})`);

  // Total GST = 1770 - 1500 = 270
  assert(fin.totalGst === 270, `Total 18% GST is 270 (got ${fin.totalGst})`);

  // CGST (9%) = 135 and SGST (9%) = 135
  assert(fin.cgst === 135, `CGST 9% is 135 (got ${fin.cgst})`);
  assert(fin.sgst === 135, `SGST 9% is 135 (got ${fin.sgst})`);

  // Platform fee = 10% on 1500 = 150
  assert(fin.platformFee === 150, `Platform commission is 150 (got ${fin.platformFee})`);

  // Provider net payout = 1770 - 150 = 1620
  assert(fin.providerNetPayout === 1620, `Provider net payout is 1620 (got ${fin.providerNetPayout})`);

  // Average order value on completed = 1770 / 2 = 885
  assert(fin.averageOrderValue === 885, `Average Order Value is 885 (got ${fin.averageOrderValue})`);

  // Test 2: Conversion Funnel calculations
  const funnel = calculateConversionMetrics(
    100, // holds
    20,  // confirmed
    60,  // completed
    10,  // cancelled
    ['cust1', 'cust2', 'cust1', 'cust3', 'cust1', 'cust2'] // repeat customer check
  );

  // Hold-to-booking = (20 + 60) / 100 = 80%
  assert(funnel.holdToBookingConversionRate === 80, `Hold to booking rate is 80% (got ${funnel.holdToBookingConversionRate}%)`);

  // Fulfillment rate = 60 / (20 + 60) = 75%
  assert(funnel.fulfillmentRate === 75, `Fulfillment rate is 75% (got ${funnel.fulfillmentRate}%)`);

  // Cancellation rate = 10 / (80 + 10) = 11.1%
  assert(funnel.cancellationRate === 11.1, `Cancellation rate is 11.1% (got ${funnel.cancellationRate}%)`);

  // Repeat customer rate: cust1 (3 bookings), cust2 (2 bookings), cust3 (1 booking) => 2/3 = 66.7%
  assert(funnel.repeatCustomerRate === 66.7, `Repeat customer rate is 66.7% (got ${funnel.repeatCustomerRate}%)`);

  // Test 3: Mumbai Locality Demand Aggregation
  const localityBookings = [
    { customerAddress: '#42, Link Road, Andheri West, Mumbai', totalAmount: 450 },
    { customerAddress: '#12, Lokhandwala, Andheri West, Mumbai', totalAmount: 550 },
    { customerAddress: '#105, Pali Hill, Bandra West, Mumbai', totalAmount: 800 },
    { customerAddress: '#8, Hiranandani Gardens, Powai, Mumbai', totalAmount: 200 },
  ];

  const localityShare = calculateLocalityDemand(localityBookings);
  assert(localityShare.length === 3, `Identified 3 localities with demand (got ${localityShare.length})`);
  assert(localityShare[0].locality === 'Andheri', `Top locality is Andheri (got ${localityShare[0].locality})`);
  assert(localityShare[0].revenue === 1000, `Andheri revenue is 1000 (got ${localityShare[0].revenue})`);
  assert(localityShare[0].count === 2, `Andheri booking count is 2 (got ${localityShare[0].count})`);
  assert(localityShare[0].percentageShare === 50, `Andheri percentage share is 50% (got ${localityShare[0].percentageShare}%)`);

  // Test 4: Moderation Performance Metrics
  const moderation = calculateModerationPerformance([1.5, 2.0, 2.5], 10, 8, 7);
  assert(moderation.averageResolutionHours === 2.0, `Average resolution is 2.0h (got ${moderation.averageResolutionHours}h)`);
  assert(moderation.autoFlagAccuracyPercent === 87.5, `AI auto-flag accuracy is 87.5% (got ${moderation.autoFlagAccuracyPercent}%)`);

  console.log('\n🎉 ALL ANALYTICS ENGINE UNIT TESTS PASSED SUCCESSFULLY!\n');
}

runAnalyticsTestSuite();

