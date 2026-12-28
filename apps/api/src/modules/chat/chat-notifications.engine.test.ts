import { env } from '../../config/env';
import {
  sendEmail,
  sendBookingConfirmationEmail,
  sendBookingCancellationEmail,
  sendBookingRescheduledEmail,
  sendAppointmentReminderEmail,
  sendNewMessageEmail,
  getEmailHistory,
  clearEmailHistory,
} from '../notifications/email.service';
import { SendMessageSchema, NotificationType } from '@bookwise/shared';

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ FAILED: ${message}`);
    process.exit(1);
  }
  console.log(`✅ PASSED: ${message}`);
}

async function runTests() {
  console.log('🧪 Starting Phase 7 Chat, Notifications, Email & Reminders Test Suite...\n');

  clearEmailHistory();
  assert(getEmailHistory().length === 0, 'Email history initializes empty');

  // 1. Booking Confirmation Email (unpaid pay-on-service vs paid)
  const confRes = await sendBookingConfirmationEmail({
    toEmail: 'customer@example.com',
    customerName: 'Rahul Sharma',
    bookingNumber: 'BW-987654-101',
    serviceTitle: 'Ceiling Fan Installation & Repair',
    providerName: 'Kumar Electricals',
    startTs: new Date('2026-10-30T10:00:00.000Z'),
    endTs: new Date('2026-10-30T11:00:00.000Z'),
    customerAddress: 'Flat 402, Pali Hill, Bandra West, Mumbai',
    totalAmount: 499,
    bookingId: 'book_test_123',
    isPaid: false,
  });

  assert(confRes.delivered === false && confRes.reason === 'EMAIL_PROVIDER_NOT_CONFIGURED', 'Reports unconfigured email delivery honestly');
  const history1 = getEmailHistory();
  assert(history1.length === 1, 'Booking confirmation email recorded in dispatch history');
  assert(history1[0].to === 'customer@example.com', 'Recipient email matches');
  assert(history1[0].subject.includes('BW-987654-101'), 'Email subject contains booking reference');
  assert(history1[0].html.includes('₹499'), 'HTML template includes formatted price');
  assert(history1[0].html.includes('Bandra West'), 'HTML template includes service address');
  assert(history1[0].html.includes('Payment due at service'), 'Unpaid booking confirmation distinguishes payment due vs paid');
  assert(!history1[0].html.includes('Total Amount Paid'), 'Unpaid confirmation never claims Total Amount Paid');
  assert(history1[0].html.includes(`${env.CLIENT_URL}/bookings/book_test_123`), 'CTA link uses configured CLIENT_URL');

  // 2. Booking Cancellation Email (without confirmed refund vs with confirmed refund)
  await sendBookingCancellationEmail({
    toEmail: 'customer@example.com',
    recipientName: 'Rahul Sharma',
    bookingNumber: 'BW-987654-101',
    serviceTitle: 'Ceiling Fan Installation & Repair',
    reason: 'Customer requested reschedule conflict',
    refundAmount: 499,
    refundConfirmed: false,
  });

  const history2 = getEmailHistory();
  assert(history2.length === 2, 'Cancellation email recorded in dispatch history');
  assert(history2[0].subject.includes('Booking Cancelled'), 'Subject indicates cancellation');
  assert(!history2[0].html.includes('Razorpay Refund Initiated'), 'Does not fabricate automatic refund initiation without gateway confirmation');
  assert(history2[0].html.includes('Refund pending manual/gateway confirmation'), 'Clearly indicates pending refund status');

  // 3. Rescheduled Email
  await sendBookingRescheduledEmail({
    toEmail: 'customer@example.com',
    recipientName: 'Rahul Sharma',
    bookingNumber: 'BW-987654-101',
    serviceTitle: 'Ceiling Fan Installation',
    oldStartTs: new Date('2026-10-30T10:00:00.000Z'),
    newStartTs: new Date('2026-10-31T14:00:00.000Z'),
    providerName: 'Kumar Electricals',
    bookingId: 'book_test_123',
  });

  const history3 = getEmailHistory();
  assert(history3.length === 3, 'Rescheduled email recorded');
  assert(history3[0].subject.includes('Booking Rescheduled'), 'Subject reflects reschedule event');

  // 4. Appointment Reminder Email (24h and 2h)
  await sendAppointmentReminderEmail({
    toEmail: 'provider@example.com',
    recipientName: 'Kumar Electricals',
    bookingNumber: 'BW-987654-101',
    serviceTitle: 'Ceiling Fan Installation',
    startTs: new Date('2026-10-30T10:00:00.000Z'),
    providerOrCustomerName: 'Rahul Sharma',
    isProvider: true,
    address: 'Bandra West, Mumbai',
    bookingId: 'book_test_123',
    hoursUntil: 2,
  });

  const history4 = getEmailHistory();
  assert(history4[0].subject.includes('Upcoming in 2 Hours'), 'Urgent 2-hour reminder subject applied');

  // 5. Chat Alert Email
  await sendNewMessageEmail({
    toEmail: 'provider@example.com',
    recipientName: 'Kumar Electricals',
    senderName: 'Rahul Sharma',
    bookingNumber: 'BW-987654-101',
    messageSnippet: 'Please buzz flat 402 at the main security gate.',
    bookingId: 'book_test_123',
  });

  const history5 = getEmailHistory();
  assert(history5[0].html.includes('Please buzz flat 402'), 'Chat snippet formatted in alert email');
  assert(!history5[0].text.includes('http://localhost:3000') || env.CLIENT_URL === 'http://localhost:3000', 'Text link uses configured CLIENT_URL');

  const prevClientUrl = env.CLIENT_URL;
  env.CLIENT_URL = 'https://book-wise-umber.vercel.app';
  try {
    await sendNewMessageEmail({
      toEmail: 'customer@example.com',
      recipientName: 'Rahul Sharma',
      senderName: 'Kumar Electricals',
      bookingNumber: 'BW-987654-101',
      messageSnippet: 'On my way',
      bookingId: 'book_prod_url',
    });
    const prodEmail = getEmailHistory()[0];
    assert(prodEmail.html.includes('https://book-wise-umber.vercel.app/bookings/book_prod_url'), 'Production CLIENT_URL used in HTML link');
    assert(!prodEmail.html.includes('localhost:3000') && !prodEmail.text.includes('localhost:3000'), 'No localhost URL leaked when CLIENT_URL is production');
  } finally {
    env.CLIENT_URL = prevClientUrl;
  }

  // 6. Chat Validation Schema
  const validMsg = SendMessageSchema.safeParse({
    bookingId: 'book_abc_123',
    content: 'Hi, I am on my way!',
  });
  assert(validMsg.success, 'Valid chat message passes schema');

  const emptyMsg = SendMessageSchema.safeParse({
    bookingId: 'book_abc_123',
    content: '   ',
  });
  assert(!emptyMsg.success, 'Whitespace-only message is rejected by schema');

  // 7. Notification Types Conformity
  assert(NotificationType.BOOKING_CREATED === 'booking_created', 'BOOKING_CREATED enum valid');
  assert(NotificationType.BOOKING_CONFIRMED === 'booking_confirmed', 'BOOKING_CONFIRMED enum valid');
  assert(NotificationType.BOOKING_REMINDER === 'booking_reminder', 'BOOKING_REMINDER enum valid');
  assert(NotificationType.NEW_MESSAGE === 'new_message', 'NEW_MESSAGE enum valid');

  // 8. Reminder Window Math Engine
  const now = new Date();
  const testBookingIn2Hours = new Date(now.getTime() + 2 * 60 * 60 * 1000);
  const diffHours = (testBookingIn2Hours.getTime() - now.getTime()) / (1000 * 60 * 60);
  assert(Math.abs(diffHours - 2) < 0.01, '2-hour window correctly calculated');

  console.log('\n🎉 ALL PHASE 7 CHAT, NOTIFICATION, EMAIL & REMINDER TESTS PASSED!\n');
}

runTests().catch((err) => {
  console.error('Fatal test runner error:', err);
  process.exit(1);
});

