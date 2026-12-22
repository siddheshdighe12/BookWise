import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  SignupSchema,
  LoginSchema,
  HoldSlotSchema,
  CreateBookingSchema,
  CancelBookingSchema,
  RescheduleBookingSchema,
  VerifyPaymentSchema,
  CreateReviewSchema,
  SendMessageSchema,
  ProviderOnboardingSchema,
  AvailabilityQuerySchema,
  UserRole,
  ReviewFlagReason,
} from '@bookwise/shared';

describe('Validation Schemas Unit Tests (@bookwise/shared)', () => {
  describe('SignupSchema', () => {
    it('should successfully validate a correct Indian signup payload', () => {
      const valid = {
        email: 'priya.sharma@example.com',
        password: 'Password123',
        name: 'Priya Sharma',
        phone: '+919876543210',
        role: UserRole.CUSTOMER,
      };
      const result = SignupSchema.safeParse(valid);
      assert.equal(result.success, true);
      if (result.success) {
        assert.equal(result.data.email, 'priya.sharma@example.com');
        assert.equal(result.data.role, UserRole.CUSTOMER);
      }
    });

    it('should accept 10-digit mobile number without +91 prefix', () => {
      const valid = {
        email: 'rahul.verma@example.com',
        password: 'SecurePass1',
        name: 'Rahul Verma',
        phone: '9876543210',
      };
      const result = SignupSchema.safeParse(valid);
      assert.equal(result.success, true);
    });

    it('should reject invalid Indian phone numbers', () => {
      const invalidPhones = [
        '1234567890',     // Starts with 1 (Indian mobiles start with 6-9)
        '98765',          // Too short
        '9876543210123',  // Too long
        'abcdefghij',     // Non-digits
        '+19876543210',   // Country code other than +91
      ];

      for (const phone of invalidPhones) {
        const result = SignupSchema.safeParse({
          email: 'test@example.com',
          password: 'Password123',
          name: 'Test User',
          phone,
        });
        assert.equal(result.success, false, `Expected phone ${phone} to be rejected`);
      }
    });

    it('should reject weak passwords missing complexity requirements', () => {
      const weakPasswords = [
        { pass: 'short1A', reason: 'Less than 8 chars' },
        { pass: 'nouppercase123', reason: 'No uppercase' },
        { pass: 'NOLOWERCASE123', reason: 'No lowercase' },
        { pass: 'NoDigitsHere', reason: 'No digits' },
      ];

      for (const { pass, reason } of weakPasswords) {
        const result = SignupSchema.safeParse({
          email: 'test@example.com',
          password: pass,
          name: 'Test User',
        });
        assert.equal(result.success, false, `Expected password "${pass}" to fail: ${reason}`);
      }
    });

    it('should reject invalid emails and lowercase valid emails', () => {
      const invalidEmail = SignupSchema.safeParse({
        email: 'invalid-email-address',
        password: 'Password123',
        name: 'Test User',
      });
      assert.equal(invalidEmail.success, false);

      const uppercaseEmail = SignupSchema.safeParse({
        email: 'USER@EXAMPLE.COM',
        password: 'Password123',
        name: 'Test User',
      });
      assert.equal(uppercaseEmail.success, true);
      if (uppercaseEmail.success) {
        assert.equal(uppercaseEmail.data.email, 'user@example.com');
      }
    });
  });

  describe('LoginSchema', () => {
    it('should validate valid login credentials', () => {
      const result = LoginSchema.safeParse({
        email: 'customer@bookwise.in',
        password: 'Password123',
      });
      assert.equal(result.success, true);
    });

    it('should reject empty password or invalid email', () => {
      const res1 = LoginSchema.safeParse({ email: 'customer@bookwise.in', password: '' });
      assert.equal(res1.success, false);

      const res2 = LoginSchema.safeParse({ email: 'not-an-email', password: 'Password123' });
      assert.equal(res2.success, false);
    });
  });

  describe('HoldSlotSchema & CreateBookingSchema', () => {
    it('should validate slot hold with valid ISO 8601 timestamps', () => {
      const now = new Date();
      const start = new Date(now.getTime() + 86400000).toISOString();
      const end = new Date(now.getTime() + 90000000).toISOString();

      const result = HoldSlotSchema.safeParse({
        providerId: 'prov_123',
        serviceId: 'srv_456',
        startTs: start,
        endTs: end,
      });
      assert.equal(result.success, true);
    });

    it('should reject non-ISO timestamps in HoldSlotSchema', () => {
      const result = HoldSlotSchema.safeParse({
        providerId: 'prov_123',
        serviceId: 'srv_456',
        startTs: 'tomorrow morning at 10am',
        endTs: 'tomorrow at 11am',
      });
      assert.equal(result.success, false);
    });

    it('should require customerAddress in CreateBookingSchema', () => {
      const now = new Date();
      const result = CreateBookingSchema.safeParse({
        providerId: 'prov_123',
        serviceId: 'srv_456',
        startTs: new Date(now.getTime() + 86400000).toISOString(),
        endTs: new Date(now.getTime() + 90000000).toISOString(),
        customerAddress: 'Flat 402, Sea Green Apts, Bandra West, Mumbai',
      });
      assert.equal(result.success, true);

      const missingAddress = CreateBookingSchema.safeParse({
        providerId: 'prov_123',
        serviceId: 'srv_456',
        startTs: new Date(now.getTime() + 86400000).toISOString(),
        endTs: new Date(now.getTime() + 90000000).toISOString(),
        customerAddress: '123', // < 5 characters
      });
      assert.equal(missingAddress.success, false);
    });
  });

  describe('CancelBookingSchema & RescheduleBookingSchema', () => {
    it('should enforce cancellation reason minimum length of 5 characters', () => {
      const short = CancelBookingSchema.safeParse({ reason: 'bad' });
      assert.equal(short.success, false);

      const valid = CancelBookingSchema.safeParse({ reason: 'Family emergency, need to reschedule later' });
      assert.equal(valid.success, true);
    });

    it('should validate ISO timestamps in RescheduleBookingSchema', () => {
      const valid = RescheduleBookingSchema.safeParse({
        newStartTs: new Date(Date.now() + 172800000).toISOString(),
        newEndTs: new Date(Date.now() + 176400000).toISOString(),
        reason: 'Client requested shift in time',
      });
      assert.equal(valid.success, true);
    });
  });

  describe('VerifyPaymentSchema', () => {
    it('should validate all required Razorpay verification fields', () => {
      const valid = {
        bookingId: 'book_123',
        razorpayOrderId: 'order_ABC123',
        razorpayPaymentId: 'pay_XYZ789',
        razorpaySignature: 'a1b2c3d4e5f6',
      };
      const result = VerifyPaymentSchema.safeParse(valid);
      assert.equal(result.success, true);
    });

    it('should reject missing signature or missing payment ID', () => {
      const invalid = {
        bookingId: 'book_123',
        razorpayOrderId: 'order_ABC123',
        razorpayPaymentId: '',
        razorpaySignature: '',
      };
      const result = VerifyPaymentSchema.safeParse(invalid);
      assert.equal(result.success, false);
    });
  });

  describe('CreateReviewSchema', () => {
    it('should require integer rating between 1 and 5', () => {
      const valid5 = CreateReviewSchema.safeParse({
        bookingId: 'book_123',
        rating: 5,
        comment: 'Excellent plumbing work done promptly!',
      });
      assert.equal(valid5.success, true);

      const invalidRating0 = CreateReviewSchema.safeParse({
        bookingId: 'book_123',
        rating: 0,
        comment: 'Terrible experience completely',
      });
      assert.equal(invalidRating0.success, false);

      const invalidRating6 = CreateReviewSchema.safeParse({
        bookingId: 'book_123',
        rating: 6,
        comment: 'Exceeded 5 stars',
      });
      assert.equal(invalidRating6.success, false);
    });

    it('should reject review comment shorter than 5 characters', () => {
      const shortComment = CreateReviewSchema.safeParse({
        bookingId: 'book_123',
        rating: 4,
        comment: 'Good',
      });
      assert.equal(shortComment.success, false);
    });
  });

  describe('SendMessageSchema', () => {
    it('should reject empty or whitespace-only message content', () => {
      const empty = SendMessageSchema.safeParse({
        bookingId: 'book_123',
        content: '   ',
      });
      assert.equal(empty.success, false);

      const valid = SendMessageSchema.safeParse({
        bookingId: 'book_123',
        content: 'Hello, what time will you arrive?',
      });
      assert.equal(valid.success, true);
    });
  });

  describe('ProviderOnboardingSchema', () => {
    it('should validate 6-digit Indian PIN codes and Mumbai defaults', () => {
      const valid = {
        businessName: 'Apex Electricals',
        bio: 'Professional certified electrician with over 10 years experience across Mumbai.',
        categoryId: '00000000-0000-0000-0000-000000000001',
        address: 'Shop 12, Link Road, Andheri West',
        postalCode: '400053',
        latitude: 19.1363,
        longitude: 72.8277,
      };
      const result = ProviderOnboardingSchema.safeParse(valid);
      assert.equal(result.success, true);
      if (result.success) {
        assert.equal(result.data.city, 'Mumbai');
        assert.equal(result.data.state, 'Maharashtra');
      }
    });

    it('should reject invalid PIN codes', () => {
      const invalidPin = ProviderOnboardingSchema.safeParse({
        businessName: 'Apex Electricals',
        bio: 'Professional certified electrician with over 10 years experience across Mumbai.',
        categoryId: '00000000-0000-0000-0000-000000000001',
        address: 'Shop 12, Link Road, Andheri West',
        postalCode: '40005', // 5 digits
        latitude: 19.1363,
        longitude: 72.8277,
      });
      assert.equal(invalidPin.success, false);
    });
  });
});
