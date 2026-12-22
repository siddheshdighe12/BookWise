/**
 * Analytics & Performance Metrics Calculation Engine for Bookwise
 * Pure TypeScript logic for computing provider performance, platform GMV,
 * GST tax reconciliation, conversion funnels, and locality distribution.
 */

export interface BookingRevenueRecord {
  id: string;
  totalAmount: number;
  status: string; // 'pending' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'expired'
  createdAt: string | Date;
  customerAddress?: string;
  categorySlug?: string;
  customerId?: string;
}

export interface FinancialSummary {
  grossGmv: number;
  completedGmv: number;
  totalGst: number;
  cgst: number;
  sgst: number;
  netBaseAmount: number;
  platformFee: number;
  providerNetPayout: number;
  averageOrderValue: number;
  completedBookingsCount: number;
}

export interface ConversionFunnel {
  holdsCount: number;
  confirmedCount: number;
  completedCount: number;
  cancelledCount: number;
  holdToBookingConversionRate: number; // percentage (0 - 100)
  fulfillmentRate: number; // percentage (0 - 100)
  cancellationRate: number; // percentage (0 - 100)
  repeatCustomerRate: number; // percentage (0 - 100)
}

export interface LocalityShare {
  locality: string;
  count: number;
  revenue: number;
  percentageShare: number;
}

export interface CategoryShare {
  category: string;
  slug: string;
  bookingCount: number;
  gmv: number;
  percentageShare: number;
}

export interface ModerationPerformance {
  totalFlags: number;
  autoFlaggedCount: number;
  autoFlagAccuracyPercent: number;
  averageResolutionHours: number;
}

/**
 * Standard Indian GST calculation for services in Maharashtra (MH-27):
 * Inclusive 18% GST = Base * 1.18 => Base = Total / 1.18
 * CGST = 9%, SGST = 9%
 * Platform commission standard = 10% on base amount
 */
export function calculateFinancialMetrics(
  bookings: BookingRevenueRecord[],
  platformCommissionRate = 0.10
): FinancialSummary {
  let grossGmv = 0;
  let completedGmv = 0;
  let completedCount = 0;

  for (const b of bookings) {
    if (b.status !== 'cancelled' && b.status !== 'expired') {
      grossGmv += b.totalAmount;
    }
    if (b.status === 'completed') {
      completedGmv += b.totalAmount;
      completedCount++;
    }
  }

  // Calculate GST on completed revenue (18% inclusive)
  const netBaseAmount = Math.round((completedGmv / 1.18) * 100) / 100;
  const totalGst = Math.round((completedGmv - netBaseAmount) * 100) / 100;
  const cgst = Math.round((totalGst / 2) * 100) / 100;
  const sgst = Math.round((totalGst - cgst) * 100) / 100;

  // Platform Commission & Provider Payout
  const platformFee = Math.round(netBaseAmount * platformCommissionRate * 100) / 100;
  const providerNetPayout = Math.round((completedGmv - platformFee) * 100) / 100;
  const averageOrderValue = completedCount > 0 ? Math.round((completedGmv / completedCount) * 100) / 100 : 0;

  return {
    grossGmv: Math.round(grossGmv * 100) / 100,
    completedGmv: Math.round(completedGmv * 100) / 100,
    totalGst,
    cgst,
    sgst,
    netBaseAmount,
    platformFee,
    providerNetPayout,
    averageOrderValue,
    completedBookingsCount: completedCount,
  };
}

/**
 * Calculates conversion rates across booking lifecycle states
 */
export function calculateConversionMetrics(
  holdsCount: number,
  confirmedCount: number,
  completedCount: number,
  cancelledCount: number,
  customerIds: string[] = []
): ConversionFunnel {
  const totalActiveBookings = confirmedCount + completedCount;

  // Hold-to-booking conversion: how many held slots converted into confirmed/completed
  const holdToBookingConversionRate =
    holdsCount > 0 ? Math.round((totalActiveBookings / holdsCount) * 1000) / 10 : 0;

  // Fulfillment rate: how many confirmed bookings reached completed state
  const fulfillmentRate =
    totalActiveBookings > 0
      ? Math.round((completedCount / totalActiveBookings) * 1000) / 10
      : 0;

  // Cancellation rate: relative to all non-hold transactions
  const totalAttempted = totalActiveBookings + cancelledCount;
  const cancellationRate =
    totalAttempted > 0 ? Math.round((cancelledCount / totalAttempted) * 1000) / 10 : 0;

  // Repeat Customer Rate: customers with > 1 booking
  let repeatCustomerRate = 0;
  if (customerIds.length > 0) {
    const counts: Record<string, number> = {};
    for (const id of customerIds) {
      counts[id] = (counts[id] || 0) + 1;
    }
    const uniqueCustomers = Object.keys(counts).length;
    const repeatCustomers = Object.values(counts).filter((c) => c > 1).length;
    repeatCustomerRate = uniqueCustomers > 0 ? Math.round((repeatCustomers / uniqueCustomers) * 1000) / 10 : 0;
  }

  return {
    holdsCount,
    confirmedCount,
    completedCount,
    cancelledCount,
    holdToBookingConversionRate: Math.min(100, holdToBookingConversionRate),
    fulfillmentRate: Math.min(100, fulfillmentRate),
    cancellationRate: Math.min(100, cancellationRate),
    repeatCustomerRate: Math.min(100, repeatCustomerRate),
  };
}

/**
 * Maps bookings to major Mumbai localities
 */
export function calculateLocalityDemand(
  bookings: Array<{ customerAddress?: string; totalAmount: number }>
): LocalityShare[] {
  const localities = [
    'Andheri',
    'Bandra',
    'Juhu',
    'Powai',
    'Goregaon',
    'Malad',
    'Kandivali',
    'Borivali',
    'Dadar',
    'Worli',
    'Lower Parel',
    'Colaba',
    'Chembur',
    'Ghatkopar',
    'Mulund',
    'Thane',
    'Vashi',
    'Nerul',
  ];

  const localityData: Record<string, { count: number; revenue: number }> = {};
  for (const loc of localities) {
    localityData[loc] = { count: 0, revenue: 0 };
  }
  localityData['Other Mumbai'] = { count: 0, revenue: 0 };

  let totalRevenue = 0;

  for (const b of bookings) {
    const addr = b.customerAddress || '';
    let matchedLoc = 'Other Mumbai';
    for (const loc of localities) {
      if (addr.toLowerCase().includes(loc.toLowerCase())) {
        matchedLoc = loc;
        break;
      }
    }
    localityData[matchedLoc].count += 1;
    localityData[matchedLoc].revenue += b.totalAmount;
    totalRevenue += b.totalAmount;
  }

  return Object.entries(localityData)
    .filter(([_, data]) => data.count > 0)
    .map(([locality, data]) => ({
      locality,
      count: data.count,
      revenue: Math.round(data.revenue * 100) / 100,
      percentageShare:
        totalRevenue > 0
          ? Math.round((data.revenue / totalRevenue) * 1000) / 10
          : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue);
}

/**
 * Calculates marketplace SLA and review moderation efficiency
 */
export function calculateModerationPerformance(
  resolutionTimesHours: number[],
  totalFlags: number,
  autoFlaggedCount: number,
  confirmedFlagsCount: number
): ModerationPerformance {
  const totalResTime = resolutionTimesHours.reduce((sum, h) => sum + h, 0);
  const averageResolutionHours =
    resolutionTimesHours.length > 0
      ? Math.round((totalResTime / resolutionTimesHours.length) * 10) / 10
      : 0;

  const autoFlagAccuracyPercent =
    autoFlaggedCount > 0
      ? Math.round((confirmedFlagsCount / autoFlaggedCount) * 1000) / 10
      : 100;

  return {
    totalFlags,
    autoFlaggedCount,
    autoFlagAccuracyPercent: Math.min(100, autoFlagAccuracyPercent),
    averageResolutionHours,
  };
}

