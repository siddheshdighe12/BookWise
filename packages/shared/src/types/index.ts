import { z } from 'zod';
import { NotificationType } from '../enums';
import {
  ApiResponseSchema,
  AvailabilityExceptionSchema,
  AvailabilityQuerySchema,
  AvailabilityRuleSchema,
  CancelBookingSchema,
  CoordinatesSchema,
  CreateBookingSchema,
  CreateNotificationSchema,
  CreateRazorpayOrderSchema,
  CreateReviewSchema,
  FlagReviewSchema,
  ForgotPasswordSchema,
  HoldSlotSchema,
  LoginSchema,
  PaginationQuerySchema,
  ProviderOnboardingSchema,
  ProviderProfileUpdateSchema,
  ProviderReplySchema,
  ProviderSearchQuerySchema,
  RefundPaymentSchema,
  RescheduleBookingSchema,
  ResetPasswordSchema,
  ResolveReviewFlagSchema,
  SendMessageSchema,
  ServiceCreateSchema,
  ServiceUpdateSchema,
  SetAvailabilityRulesSchema,
  SignupSchema,
  VerifyPaymentSchema,
} from '../schemas';

export type PaginationQuery = z.infer<typeof PaginationQuerySchema>;
export type Coordinates = z.infer<typeof CoordinatesSchema>;
export type ApiResponse<T = any> = {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
};

export type SignupInput = z.infer<typeof SignupSchema>;
export type LoginInput = z.infer<typeof LoginSchema>;
export type ForgotPasswordInput = z.infer<typeof ForgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof ResetPasswordSchema>;

export type ProviderOnboardingInput = z.infer<typeof ProviderOnboardingSchema>;
export type ProviderProfileUpdateInput = z.infer<typeof ProviderProfileUpdateSchema>;
export type ServiceCreateInput = z.infer<typeof ServiceCreateSchema>;
export type ServiceUpdateInput = z.infer<typeof ServiceUpdateSchema>;
export type AvailabilityRuleInput = z.infer<typeof AvailabilityRuleSchema>;
export type SetAvailabilityRulesInput = z.infer<typeof SetAvailabilityRulesSchema>;
export type AvailabilityExceptionInput = z.infer<typeof AvailabilityExceptionSchema>;
export type AvailabilityQuery = z.infer<typeof AvailabilityQuerySchema>;
export type ProviderSearchQuery = z.infer<typeof ProviderSearchQuerySchema>;

export interface TimeSlot {
  startTime: string; // "09:00"
  endTime: string;   // "10:00"
  startIso: string;  // "2026-10-28T09:00:00.000+05:30"
  endIso: string;    // "2026-10-28T10:00:00.000+05:30"
  isAvailable: boolean;
  reason?: string;
}

export interface DayAvailability {
  date: string;
  dayOfWeek: string;
  isOpen: boolean;
  slots: TimeSlot[];
  reason?: string;
}

export type HoldSlotInput = z.infer<typeof HoldSlotSchema>;
export type CreateBookingInput = z.infer<typeof CreateBookingSchema>;
export type CancelBookingInput = z.infer<typeof CancelBookingSchema>;
export type RescheduleBookingInput = z.infer<typeof RescheduleBookingSchema>;

export type CreateRazorpayOrderInput = z.infer<typeof CreateRazorpayOrderSchema>;
export type VerifyPaymentInput = z.infer<typeof VerifyPaymentSchema>;
export type RefundPaymentInput = z.infer<typeof RefundPaymentSchema>;

export type CreateReviewInput = z.infer<typeof CreateReviewSchema>;
export type ProviderReplyInput = z.infer<typeof ProviderReplySchema>;
export type FlagReviewInput = z.infer<typeof FlagReviewSchema>;
export type ResolveReviewFlagInput = z.infer<typeof ResolveReviewFlagSchema>;

export interface ReviewItem {
  id: string;
  bookingId: string;
  bookingNumber?: string;
  customerId: string;
  customerName: string;
  customerAvatarUrl?: string | null;
  providerId: string;
  providerName?: string;
  serviceTitle?: string;
  rating: number;
  comment: string;
  photos: string[];
  isFlagged: boolean;
  flagReason?: string | null;
  providerReply?: string | null;
  replyCreatedAt?: string | null;
  createdAt: string;
}

export interface ReviewFlagItem {
  id: string;
  reviewId: string;
  review: {
    id: string;
    rating: number;
    comment: string;
    providerId: string;
    providerName: string;
    customerName: string;
    bookingNumber: string;
  };
  reportedByUserId: string;
  reportedByName: string;
  reason: string;
  details?: string | null;
  status: string;
  adminNotes?: string | null;
  createdAt: string;
}

export interface AuditLogItem {
  id: string;
  adminId?: string | null;
  adminName?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: any;
  ipAddress?: string | null;
  createdAt: string;
}

export interface AdminStats {
  totalUsers: number;
  totalCustomers: number;
  totalProviders: number;
  verifiedProviders: number;
  pendingProviders?: number;
  totalBookings: number;
  confirmedBookings?: number;
  completedBookings: number;
  cancelledBookings?: number;
  pendingBookings?: number;
  totalBookingValue?: number;
  collectedPaymentRevenue?: number;
  pendingFlagsCount: number;
  totalReviewsCount: number;
  platformAverageRating: number;
  recentBookings?: Array<{
    id: string;
    bookingNumber: string;
    status: string;
    totalAmount: number;
    startTs: string;
    customerName: string;
    providerName: string;
    serviceTitle: string;
  }>;
  recentProviders?: Array<{
    id: string;
    businessName: string;
    city: string;
    isVerified: boolean;
    createdAt: string;
    categoryName: string;
  }>;
}

export type SendMessageInput = z.infer<typeof SendMessageSchema>;
export type CreateNotificationInput = z.infer<typeof CreateNotificationSchema>;

export interface ChatMessage {
  id: string;
  bookingId: string;
  senderId: string;
  senderName?: string;
  senderRole?: string;
  receiverId: string;
  content: string;
  isRead: boolean;
  readAt?: string | null;
  createdAt: string;
}

export interface ConversationSummary {
  bookingId: string;
  bookingNumber: string;
  serviceTitle: string;
  otherUser: {
    id: string;
    name: string;
    role: string;
    avatarUrl?: string | null;
    businessName?: string;
  };
  lastMessage?: ChatMessage | null;
  unreadCount: number;
  bookingStatus: string;
  startTs: string;
  endTs: string;
}

export interface InAppNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  link?: string | null;
  isRead: boolean;
  createdAt: string;
}

