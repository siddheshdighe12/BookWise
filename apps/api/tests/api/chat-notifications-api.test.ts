process.env.NODE_ENV = 'test';
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import app from '../../src/index';
import { createTestClient } from '../helpers/test-client';
import { prisma } from '../../src/config/prisma';
import { customerAuthHeader, TEST_CUSTOMER, TEST_PROVIDER } from '../helpers/auth-helper';

const client = createTestClient(app);

describe('Chat & Real-Time Notifications API Routes', () => {
  const originalBookingFindMany = prisma.booking.findMany;
  const originalBookingFindUnique = prisma.booking.findUnique;
  const originalMessageFindMany = prisma.message.findMany;
  const originalMessageCount = prisma.message.count;
  const originalMessageCreate = prisma.message.create;
  const originalMessageUpdateMany = prisma.message.updateMany;
  const originalNotificationFindMany = prisma.notification.findMany;
  const originalNotificationCreate = prisma.notification.create;
  const originalNotificationCount = prisma.notification.count;
  const originalNotificationUpdateMany = prisma.notification.updateMany;

  const mockBookingId = 'bkg_chat_test_001';
  const mockBooking: any = {
    id: mockBookingId,
    bookingNumber: 'BW-333333-222',
    customerId: TEST_CUSTOMER.userId,
    providerId: 'prov_chat_001',
    status: 'confirmed',
    startTs: new Date(),
    endTs: new Date(Date.now() + 3600000),
    service: {
      title: 'AC Deep Service',
    },
    customer: {
      id: TEST_CUSTOMER.userId,
      name: 'Customer One',
      avatarUrl: null,
      email: TEST_CUSTOMER.email,
    },
    provider: {
      id: 'prov_chat_001',
      userId: TEST_PROVIDER.userId,
      businessName: 'AirCool Services',
      user: {
        id: TEST_PROVIDER.userId,
        name: 'Provider User',
        avatarUrl: null,
      },
    },
    messages: [],
  };

  const mockMessage: any = {
    id: 'msg_test_001',
    bookingId: mockBookingId,
    senderId: TEST_CUSTOMER.userId,
    receiverId: TEST_PROVIDER.userId,
    content: 'Hi, are you on the way?',
    isRead: false,
    readAt: null,
    createdAt: new Date(),
    sender: {
      id: TEST_CUSTOMER.userId,
      name: 'Customer One',
      role: 'CUSTOMER',
      avatarUrl: null,
    },
  };

  const mockNotification: any = {
    id: 'notif_test_001',
    userId: TEST_CUSTOMER.userId,
    type: 'booking_confirmed',
    title: 'Booking Confirmed!',
    message: 'Your appointment is confirmed for AC Deep Service',
    isRead: false,
    link: `/bookings/${mockBookingId}`,
    createdAt: new Date(),
  };

  before(() => {
    prisma.booking.findMany = (async () => [mockBooking]) as any;
    prisma.booking.findUnique = (async (args: any) => {
      if (args.where?.id === mockBookingId) {
        return mockBooking;
      }
      return null;
    }) as any;

    prisma.message.findMany = (async () => [mockMessage]) as any;
    prisma.message.count = (async () => 0) as any;
    prisma.message.create = (async (args: any) => ({
      ...mockMessage,
      ...args.data,
      id: 'msg_created_123',
    })) as any;
    prisma.message.updateMany = (async () => ({ count: 1 })) as any;

    prisma.notification.findMany = (async () => [mockNotification]) as any;
    prisma.notification.count = (async () => 1) as any;
    prisma.notification.create = (async () => ({})) as any;
    prisma.notification.updateMany = (async () => ({ count: 1 })) as any;
  });

  after(() => {
    prisma.booking.findMany = originalBookingFindMany;
    prisma.booking.findUnique = originalBookingFindUnique;
    prisma.message.findMany = originalMessageFindMany;
    prisma.message.count = originalMessageCount;
    prisma.message.create = originalMessageCreate;
    prisma.message.updateMany = originalMessageUpdateMany;
    prisma.notification.findMany = originalNotificationFindMany;
    prisma.notification.create = originalNotificationCreate;
    prisma.notification.count = originalNotificationCount;
    prisma.notification.updateMany = originalNotificationUpdateMany;
  });

  describe('GET /api/v1/chat/conversations', () => {
    it('should return active chat conversation threads for authenticated user', async () => {
      const res = await client({
        method: 'GET',
        url: '/api/v1/chat/conversations',
        headers: customerAuthHeader(),
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.ok(Array.isArray(res.body.data));
    });
  });

  describe('GET /api/v1/chat/:bookingId/messages', () => {
    it('should return chronological message history for booking thread', async () => {
      const res = await client({
        method: 'GET',
        url: `/api/v1/chat/${mockBookingId}/messages`,
        headers: customerAuthHeader(),
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.ok(Array.isArray(res.body.data?.messages));
      assert.equal(res.body.data?.messages[0]?.content, 'Hi, are you on the way?');
    });
  });

  describe('POST /api/v1/chat/:bookingId/messages', () => {
    it('should post and save new chat message', async () => {
      const res = await client({
        method: 'POST',
        url: `/api/v1/chat/${mockBookingId}/messages`,
        headers: customerAuthHeader(),
        body: {
          content: 'Please buzz flat 402 upon arrival.',
        },
      });

      assert.ok(res.status === 200 || res.status === 201);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data?.content, 'Please buzz flat 402 upon arrival.');
    });
  });

  describe('GET /api/v1/notifications', () => {
    it('should return user notifications and unread badge count', async () => {
      const res = await client({
        method: 'GET',
        url: '/api/v1/notifications',
        headers: customerAuthHeader(),
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.ok(Array.isArray(res.body.data?.notifications));
      assert.equal(res.body.data?.unreadCount, 1);
    });
  });

  describe('PATCH /api/v1/notifications/read-all', () => {
    it('should mark all notifications as read for current user', async () => {
      const res = await client({
        method: 'PATCH',
        url: '/api/v1/notifications/read-all',
        headers: customerAuthHeader(),
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data?.updatedCount, 1);
    });
  });

  describe('PATCH /api/v1/notifications/:id/read', () => {
    it('should mark single notification as read', async () => {
      const res = await client({
        method: 'PATCH',
        url: `/api/v1/notifications/${mockNotification.id}/read`,
        headers: customerAuthHeader(),
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
    });
  });
});
