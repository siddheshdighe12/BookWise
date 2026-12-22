import { prisma } from '../../config/prisma';
import { NotificationType } from '@bookwise/shared';
import { createNotification } from '../notifications/notifications.service';
import { sendAppointmentReminderEmail } from '../notifications/email.service';

/**
 * Scans upcoming confirmed bookings and dispatches 24-hour and 2-hour reminders
 */
export async function checkAndSendReminders(): Promise<{
  checked: number;
  remindersSent: number;
  details: any[];
}> {
  const now = new Date();
  
  // 24-hour window (23 to 25 hours from now)
  const window24Start = new Date(now.getTime() + 23 * 60 * 60 * 1000);
  const window24End = new Date(now.getTime() + 25 * 60 * 60 * 1000);

  // 2-hour window (1.5 to 2.5 hours from now)
  const window2Start = new Date(now.getTime() + 1.5 * 60 * 60 * 1000);
  const window2End = new Date(now.getTime() + 2.5 * 60 * 60 * 1000);

  // Fetch upcoming confirmed bookings in either window
  const upcomingBookings = await prisma.booking.findMany({
    where: {
      status: 'confirmed',
      OR: [
        {
          startTs: {
            gte: window24Start,
            lte: window24End,
          },
        },
        {
          startTs: {
            gte: window2Start,
            lte: window2End,
          },
        },
      ],
    },
    include: {
      customer: true,
      provider: {
        include: {
          user: true,
        },
      },
      service: true,
    },
  });

  let remindersSent = 0;
  const details: any[] = [];

  for (const booking of upcomingBookings) {
    const msUntilStart = booking.startTs.getTime() - now.getTime();
    const hoursUntil = Math.round(msUntilStart / (1000 * 60 * 60));
    const windowTag = hoursUntil <= 3 ? '2h' : '24h';

    // Check if reminder was already sent for this window
    const existingReminder = await prisma.notification.findFirst({
      where: {
        userId: booking.customerId,
        type: NotificationType.BOOKING_REMINDER,
        link: `/bookings/${booking.id}?reminder=${windowTag}`,
      },
    });

    if (existingReminder) {
      continue;
    }

    const link = `/bookings/${booking.id}?reminder=${windowTag}`;

    // 1. Notify Customer
    await createNotification({
      userId: booking.customerId,
      type: NotificationType.BOOKING_REMINDER,
      title: `⏰ Appointment Reminder (${windowTag === '2h' ? '2 Hours Away' : 'Tomorrow'})`,
      message: `Your appointment for "${booking.service.title}" with ${booking.provider.businessName} is on ${booking.startTs.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}.`,
      link,
    });

    // 2. Notify Provider
    await createNotification({
      userId: booking.provider.userId,
      type: NotificationType.BOOKING_REMINDER,
      title: `⏰ Upcoming Booking (${windowTag === '2h' ? '2 Hours' : 'Tomorrow'})`,
      message: `Service "${booking.service.title}" for ${booking.customer.name} at ${booking.customerAddress}.`,
      link,
    });

    // 3. Email Customer
    sendAppointmentReminderEmail({
      toEmail: booking.customer.email,
      recipientName: booking.customer.name,
      bookingNumber: booking.bookingNumber,
      serviceTitle: booking.service.title,
      startTs: booking.startTs,
      providerOrCustomerName: booking.provider.businessName,
      isProvider: false,
      address: booking.customerAddress,
      bookingId: booking.id,
      hoursUntil,
    }).catch((err) => console.error('[ReminderEmail] Failed customer email:', err));

    // 4. Email Provider
    sendAppointmentReminderEmail({
      toEmail: booking.provider.user.email,
      recipientName: booking.provider.businessName || booking.provider.user.name,
      bookingNumber: booking.bookingNumber,
      serviceTitle: booking.service.title,
      startTs: booking.startTs,
      providerOrCustomerName: booking.customer.name,
      isProvider: true,
      address: booking.customerAddress,
      bookingId: booking.id,
      hoursUntil,
    }).catch((err) => console.error('[ReminderEmail] Failed provider email:', err));

    remindersSent++;
    details.push({
      bookingId: booking.id,
      bookingNumber: booking.bookingNumber,
      hoursUntil,
      windowTag,
      customerEmail: booking.customer.email,
      providerEmail: booking.provider.user.email,
    });
  }

  return {
    checked: upcomingBookings.length,
    remindersSent,
    details,
  };
}

