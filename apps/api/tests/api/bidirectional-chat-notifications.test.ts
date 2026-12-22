process.env.NODE_ENV = 'test';
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import app from '../../src/index';
import { createTestClient } from '../helpers/test-client';
import { prisma } from '../../src/config/prisma';
import {
  TEST_CUSTOMER,
  TEST_PROVIDER,
  customerAuthHeader,
  providerAuthHeader,
  generateTestAccessToken,
} from '../helpers/auth-helper';

const client = createTestClient(app);

describe('Bidirectional Customer/Provider Chat Notifications', () => {
  const originalBookingFindUnique = prisma.booking.findUnique;
  const originalMessageCreate = prisma.message.create;
  const originalNotificationCreate = prisma.notification.create;

  const CUSTOMER_ID = TEST_CUSTOMER.userId;
  const PROVIDER_USER_ID = TEST_PROVIDER.userId;
  const UNRELATED_USER_ID = 'usr_unrelated_01';
  const BOOKING_ID = 'bkg_chat_001';

  let createdNotifications: any[] = [];
  let selfOwnedMode = false;

  beforeEach(() => {
    createdNotifications = [];
    selfOwnedMode = false;

    prisma.booking.findUnique = (async (args: any) => {
      if (args?.where?.id !== BOOKING_ID) return null;
      return {
        id: BOOKING_ID,
        bookingNumber: 'BW-617545-372',
        customerId: CUSTOMER_ID,
        status: 'confirmed',
        startTs: new Date('2026-12-21T05:30:00.000Z'),
        endTs: new Date('2026-12-21T06:00:00.000Z'),
        service: { title: 'vani electrical service' },
        customer: {
          id: CUSTOMER_ID,
          name: 'Aditya',
          email: 'aditya@example.com',
          avatarUrl: null,
        },
        provider: {
          id: 'prov_chat_01',
          userId: selfOwnedMode ? CUSTOMER_ID : PROVIDER_USER_ID,
          businessName: 'Shree Ganesh Electrical Works',
          user: {
            id: selfOwnedMode ? CUSTOMER_ID : PROVIDER_USER_ID,
            name: 'Ganesh',
            email: 'provider12@gmail.com',
            avatarUrl: null,
          },
        },
      };
    }) as any;

    prisma.message.create = (async (args: any) => ({
      id: `msg_${Date.now()}`,
      bookingId: args.data.bookingId,
      senderId: args.data.senderId,
      receiverId: args.data.receiverId,
      content: args.data.content,
      isRead: false,
      createdAt: new Date(),
      sender: {
        id: args.data.senderId,
        name: args.data.senderId === CUSTOMER_ID ? 'Aditya' : 'Ganesh',
        role: args.data.senderId === CUSTOMER_ID ? 'CUSTOMER' : 'PROVIDER',
        avatarUrl: null,
      },
    })) as any;

    prisma.notification.create = (async (args: any) => {
      const rec = {
        id: `notif_${createdNotifications.length + 1}`,
        userId: args.data.userId,
        type: args.data.type,
        title: args.data.title,
        message: args.data.message,
        link: args.data.link,
        isRead: false,
        createdAt: new Date().toISOString(),
      };
      createdNotifications.push(rec);
      return rec;
    }) as any;
  });

  afterEach(() => {
    prisma.booking.findUnique = originalBookingFindUnique;
    prisma.message.create = originalMessageCreate;
    prisma.notification.create = originalNotificationCreate;
  });

  it('1-2. Customer sends message -> provider gets 1 notification, customer gets 0', async () => {
    const res = await client({
      method: 'POST',
      url: `/api/v1/chat/${BOOKING_ID}/messages`,
      headers: customerAuthHeader(),
      body: { content: 'Please ring bell 402 when you arrive' },
    });

    assert.equal(res.status, 201);
    assert.equal(createdNotifications.length, 1);

    const notif = createdNotifications[0];
    assert.equal(notif.userId, PROVIDER_USER_ID);
    assert.notEqual(notif.userId, CUSTOMER_ID);
    assert.equal(notif.title, 'New message from Aditya');
    assert.equal(notif.message, 'Please ring bell 402 when you arrive');
    assert.equal(notif.link, `/messages?bookingId=${BOOKING_ID}`);
  });

  it('3-4. Provider sends message -> customer gets 1 notification, provider gets 0', async () => {
    const res = await client({
      method: 'POST',
      url: `/api/v1/chat/${BOOKING_ID}/messages`,
      headers: providerAuthHeader(),
      body: { content: 'ok i will come on time' },
    });

    assert.equal(res.status, 201);
    assert.equal(createdNotifications.length, 1);

    const notif = createdNotifications[0];
    assert.equal(notif.userId, CUSTOMER_ID);
    assert.notEqual(notif.userId, PROVIDER_USER_ID);
    assert.equal(notif.title, 'New message from Shree Ganesh Electrical Works');
    assert.equal(notif.message, 'ok i will come on time');
    assert.equal(notif.link, `/messages?bookingId=${BOOKING_ID}`);
  });

  it('5. Self-owned booking edge case produces zero self-notifications', async () => {
    selfOwnedMode = true;

    const res = await client({
      method: 'POST',
      url: `/api/v1/chat/${BOOKING_ID}/messages`,
      headers: customerAuthHeader(),
      body: { content: 'Testing self-owned booking message' },
    });

    assert.equal(res.status, 201);
    assert.equal(createdNotifications.length, 0);
  });

  it('6. Unauthorized user cannot send messages and triggers zero notifications', async () => {
    const token = generateTestAccessToken({
      userId: UNRELATED_USER_ID,
      email: 'stranger@example.com',
      role: 'CUSTOMER',
      name: 'Stranger',
    });

    const res = await client({
      method: 'POST',
      url: `/api/v1/chat/${BOOKING_ID}/messages`,
      headers: { Authorization: `Bearer ${token}` },
      body: { content: 'Unauthorized message attempt' },
    });

    assert.equal(res.status, 403);
    assert.equal(createdNotifications.length, 0);
  });
});
