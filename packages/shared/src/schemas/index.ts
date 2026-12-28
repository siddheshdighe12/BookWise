import { z } from 'zod';
import { BookingStatus, DayOfWeek, NotificationType, PaymentStatus, ReviewFlagReason, UserRole } from '../enums';

// -----------------------------------------------------------------------------
// Common Schemas
// -----------------------------------------------------------------------------
export const PaginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const CoordinatesSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export const ApiResponseSchema = <T extends z.ZodTypeAny>(dataSchema: T) =>
  z.object({
    success: z.boolean(),
    data: dataSchema.optional(),
    error: z
      .object({
        code: z.string(),
        message: z.string(),
        details: z.any().optional(),
      })
      .optional(),
  });

// -----------------------------------------------------------------------------
// Auth Schemas
// -----------------------------------------------------------------------------
export const SignupSchema = z.object({
  email: z.string().email('Invalid email address').trim().toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
  name: z.string().min(2, 'Name must be at least 2 characters').trim(),
  phone: z
    .string()
    .regex(/^(?:\+91|91)?[6-9]\d{9}$/, 'Invalid Indian mobile number (+91XXXXXXXXXX)')
    .optional(),
  role: z.nativeEnum(UserRole).default(UserRole.CUSTOMER),
});

export const LoginSchema = z.object({
  email: z.string().email('Invalid email address').trim().toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const UpdateProfileSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(100).trim(),
  phone: z
    .string()
    .trim()
    .regex(/^(?:\+91|91)?[6-9]\d{9}$/, 'Invalid Indian mobile number (+91XXXXXXXXXX)')
    .nullable()
    .optional()
    .or(z.literal('')),
});

export const ForgotPasswordSchema = z.object({
  email: z.string().email('Invalid email address').trim().toLowerCase(),
});

export const ResetPasswordSchema = z.object({
  token: z.string().min(1, 'Reset token is required'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

// -----------------------------------------------------------------------------
// Provider Onboarding & Profile Schemas
// -----------------------------------------------------------------------------
export const ProviderOnboardingSchema = z.object({
  businessName: z.string().min(2, 'Business or display name is required').trim(),
  bio: z.string().min(20, 'Please write at least 20 characters describing your skills').max(1000),
  categoryId: z.string().uuid('Please select a valid service category'),
  address: z.string().min(5, 'Full street address is required'),
  city: z.string().default('Mumbai'),
  state: z.string().default('Maharashtra'),
  postalCode: z.string().regex(/^\d{6}$/, 'Enter a valid 6-digit Indian PIN code'),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  serviceRadiusKm: z.number().min(1).max(50).default(15),
  hourlyRate: z.number().min(100).max(100000).optional(),
});

export const ProviderProfileUpdateSchema = ProviderOnboardingSchema.partial();

export const ServiceCreateSchema = z.object({
  title: z.string().min(3, 'Service title must be at least 3 characters').trim(),
  description: z.string().min(10, 'Provide a clear service description'),
  price: z.number().positive('Price must be greater than 0 in INR'),
  durationMinutes: z.number().int().min(15).max(720).default(60),
  photos: z.array(z.string().url()).default([]),
  isActive: z.boolean().default(true),
});

export const ServiceUpdateSchema = ServiceCreateSchema.partial();

export const AvailabilityRuleSchema = z.object({
  dayOfWeek: z.nativeEnum(DayOfWeek),
  startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Format must be HH:MM (24-hour)'),
  endTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Format must be HH:MM (24-hour)'),
  slotDurationMinutes: z.number().int().min(15).max(240).default(60),
  isActive: z.boolean().default(true),
});

export const SetAvailabilityRulesSchema = z.object({
  rules: z.array(AvailabilityRuleSchema),
});

export const AvailabilityExceptionSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  isAvailable: z.boolean().default(false),
  startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/).optional(),
  endTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/).optional(),
  reason: z.string().max(255).optional(),
});

export const AvailabilityQuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  serviceId: z.string().uuid().optional(),
  durationMinutes: z.coerce.number().int().min(15).max(720).optional(),
  excludeBookingId: z.string().uuid().optional(),
});

// -----------------------------------------------------------------------------
// Search & Geo Query Schemas
// -----------------------------------------------------------------------------
export const ProviderSearchQuerySchema = z.object({
  categoryId: z.string().uuid().optional(),
  categorySlug: z.string().trim().optional(),
  locality: z.string().trim().max(100).optional(),
  postalCode: z.string().trim().max(12).optional(),
  lat: z.coerce.number().optional(),
  lng: z.coerce.number().optional(),
  radiusKm: z.coerce.number().positive().max(100).default(15),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().positive().optional(),
  minRating: z.coerce.number().min(1).max(5).optional(),
  availableToday: z.coerce.boolean().optional(),
  sortBy: z
    .enum([
      'nearest',
      'top_rated',
      'price_asc',
      'price_desc',
      'most_reviewed',
      'recently_verified',
      'best_match',
    ])
    .default('best_match'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
  searchQuery: z.string().trim().max(120).optional(),
});

// -----------------------------------------------------------------------------
// Booking Schemas
// -----------------------------------------------------------------------------
export const HoldSlotSchema = z.object({
  providerId: z.string().min(1, 'Provider ID is required'),
  serviceId: z.string().min(1, 'Service ID is required'),
  startTs: z.string().datetime({ message: 'Must be a valid ISO 8601 UTC timestamp' }),
  endTs: z.string().datetime({ message: 'Must be a valid ISO 8601 UTC timestamp' }),
});

export const CreateBookingSchema = z.object({
  providerId: z.string().min(1, 'Provider ID is required'),
  serviceId: z.string().min(1, 'Service ID is required'),
  startTs: z.string().datetime({ message: 'Must be a valid ISO 8601 UTC timestamp' }),
  endTs: z.string().datetime({ message: 'Must be a valid ISO 8601 UTC timestamp' }),
  notes: z.string().max(500).optional(),
  customerAddress: z.string().min(5, 'Delivery/Service address is required'),
  slotHoldId: z.string().optional(),
});

export const CancelBookingSchema = z.object({
  reason: z.string().min(5, 'Please provide a reason for cancellation').max(500),
});

export const RescheduleBookingSchema = z.object({
  newStartTs: z.string().datetime({ message: 'Must be a valid ISO 8601 UTC timestamp' }),
  newEndTs: z.string().datetime({ message: 'Must be a valid ISO 8601 UTC timestamp' }),
  reason: z.string().max(500).optional(),
});

// -----------------------------------------------------------------------------
// Payment Schemas
// -----------------------------------------------------------------------------
export const CreateRazorpayOrderSchema = z.object({
  bookingId: z.string().min(1, 'Booking ID is required'),
});

export const VerifyPaymentSchema = z.object({
  bookingId: z.string().min(1, 'Booking ID is required'),
  razorpayOrderId: z.string().min(1),
  razorpayPaymentId: z.string().min(1),
  razorpaySignature: z.string().min(1),
});

export const RefundPaymentSchema = z.object({
  reason: z.string().min(3, 'Refund reason is required').max(500),
  amount: z.number().positive().optional(),
});

// -----------------------------------------------------------------------------
// Review Schemas
// -----------------------------------------------------------------------------
export const CreateReviewSchema = z.object({
  bookingId: z.string().min(1, 'Booking ID is required'),
  rating: z.number().int().min(1).max(5),
  comment: z.string().min(5, 'Review comment must be at least 5 characters').max(1000),
  photos: z.array(z.string()).max(5).default([]),
});

export const ProviderReplySchema = z.object({
  reply: z.string().min(3).max(1000),
});

export const FlagReviewSchema = z.object({
  reason: z.nativeEnum(ReviewFlagReason),
  details: z.string().max(500).optional(),
});

export const ResolveReviewFlagSchema = z.object({
  decision: z.enum(['resolved_removed', 'resolved_kept']),
  adminNotes: z.string().max(500).optional(),
});

// -----------------------------------------------------------------------------
// Chat & Notification Schemas
// -----------------------------------------------------------------------------
export const SendMessageSchema = z.object({
  bookingId: z.string().min(1, 'Booking ID is required'),
  content: z.string().trim().min(1, 'Message cannot be empty').max(2000),
});

export const CreateNotificationSchema = z.object({
  userId: z.string().min(1),
  title: z.string().min(1),
  message: z.string().min(1),
  type: z.nativeEnum(NotificationType).default(NotificationType.SYSTEM),
  link: z.string().optional(),
});
