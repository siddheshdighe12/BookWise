export enum UserRole {
  CUSTOMER = 'CUSTOMER',
  PROVIDER = 'PROVIDER',
  ADMIN = 'ADMIN',
}

export enum BookingStatus {
  PENDING = 'pending',
  CONFIRMED = 'confirmed',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
  EXPIRED = 'expired',
  REJECTED = 'rejected',
}

export enum PaymentStatus {
  PENDING = 'pending',
  COMPLETED = 'completed',
  FAILED = 'failed',
  REFUNDED = 'refunded',
  PARTIALLY_REFUNDED = 'partially_refunded',
}

export enum DayOfWeek {
  MONDAY = 'MONDAY',
  TUESDAY = 'TUESDAY',
  WEDNESDAY = 'WEDNESDAY',
  THURSDAY = 'THURSDAY',
  FRIDAY = 'FRIDAY',
  SATURDAY = 'SATURDAY',
  SUNDAY = 'SUNDAY',
}

export enum ReviewFlagReason {
  SPAM = 'spam',
  OFFENSIVE = 'offensive',
  INAPPROPRIATE = 'inappropriate',
  FRAUDULENT = 'fraudulent',
  CONFLICT_OF_INTEREST = 'conflict_of_interest',
}

export enum ReviewFlagStatus {
  PENDING = 'pending',
  RESOLVED_REMOVED = 'resolved_removed',
  RESOLVED_KEPT = 'resolved_kept',
}

export enum NotificationType {
  BOOKING_CREATED = 'booking_created',
  BOOKING_CONFIRMED = 'booking_confirmed',
  BOOKING_REJECTED = 'booking_rejected',
  BOOKING_CANCELLED = 'booking_cancelled',
  BOOKING_REMINDER = 'booking_reminder',
  NEW_MESSAGE = 'new_message',
  REVIEW_RECEIVED = 'review_received',
  PAYOUT_PROCESSED = 'payout_processed',
  SYSTEM = 'system',
}

export const INDIA_LOCALIZATION = {
  currency: 'INR',
  currencySymbol: '₹',
  timezone: 'Asia/Kolkata',
  phoneRegex: /^(?:\+91|91)?[6-9]\d{9}$/,
  defaultCity: 'Mumbai',
  defaultCoordinates: {
    lat: 19.0760,
    lng: 72.8777,
  },
  gstRate: 0.18, // 18% GST standard for service platforms
  slotHoldMinutes: 10,
  reviewWindowDays: 14,
} as const;
