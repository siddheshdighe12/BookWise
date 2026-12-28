/**
 * Bookwise Email Notification Service
 * Responsive, branded HTML email templates for transactional updates,
 * appointment confirmations, reminders, cancellations, and chat alerts.
 */

import { env } from '../../config/env';

export interface EmailPayload {
  to: string;
  subject: string;
  html: string;
  text: string;
  metadata?: Record<string, any>;
}

export interface EmailDispatchResult {
  success: boolean;
  delivered: boolean;
  reason?: string;
  messageId: string;
}

export function getEmailClientBaseUrl(): string {
  const configured = env.CLIENT_URL?.trim().replace(/\/+$/, '');
  if (configured) {
    return configured;
  }
  return process.env.NODE_ENV === 'production' ? '' : 'http://localhost:3000';
}

function buildAppLink(path: string): string {
  const base = getEmailClientBaseUrl();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return base ? `${base}${normalizedPath}` : normalizedPath;
}

// In-memory email preview history for local testing & admin preview inspection (non-production)
const emailHistory: (EmailPayload & { id: string; sentAt: Date; delivered: boolean })[] = [];

export function getEmailHistory() {
  return emailHistory;
}

export function clearEmailHistory() {
  emailHistory.length = 0;
}

/**
 * Core send helper. No live email transport (SMTP / Resend / SendGrid) is configured yet,
 * so this reports delivery as unconfigured rather than claiming live delivery succeeded.
 */
export async function sendEmail(payload: EmailPayload): Promise<EmailDispatchResult> {
  const messageId = `msg_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  const record = {
    ...payload,
    id: messageId,
    sentAt: new Date(),
    delivered: false,
  };

  emailHistory.unshift(record);
  if (emailHistory.length > 50) {
    emailHistory.pop();
  }

  console.warn(
    `[BOOKWISE EMAIL UNCONFIGURED] Skipping external send (${messageId}) -> ${payload.subject}`
  );

  return {
    success: false,
    delivered: false,
    reason: 'EMAIL_PROVIDER_NOT_CONFIGURED',
    messageId,
  };
}

/**
 * Base email HTML wrapper with Bookwise Brand Styling
 */
function wrapHtmlTemplate(title: string, bodyContent: string, actionButton?: { text: string; url: string }): string {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #F8FAFC; margin: 0; padding: 24px; color: #1E293B; }
    .container { max-width: 600px; margin: 0 auto; background: #FFFFFF; border-radius: 16px; border: 1px solid #E2E8F0; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05); }
    .header { background: linear-gradient(135deg, #4F46E5 0%, #3730A3 100%); padding: 32px 24px; text-align: center; color: #FFFFFF; }
    .header h1 { margin: 0; font-size: 24px; font-weight: 800; letter-spacing: -0.5px; }
    .header p { margin: 6px 0 0; font-size: 14px; opacity: 0.9; }
    .badge { display: inline-block; padding: 4px 12px; border-radius: 9999px; background: rgba(255, 255, 255, 0.2); font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; margin-top: 12px; }
    .content { padding: 32px 28px; line-height: 1.6; }
    .card { background: #F1F5F9; border-radius: 12px; padding: 18px 20px; margin: 20px 0; border: 1px solid #E2E8F0; }
    .card-row { display: flex; justify-content: space-between; margin-bottom: 8px; font-size: 14px; }
    .card-row:last-child { margin-bottom: 0; }
    .card-label { color: #64748B; font-weight: 500; }
    .card-value { color: #0F172A; font-weight: 700; text-align: right; }
    .btn { display: inline-block; background-color: #4F46E5; color: #FFFFFF !important; text-decoration: none; padding: 14px 28px; border-radius: 10px; font-weight: 700; font-size: 15px; text-align: center; margin-top: 24px; box-shadow: 0 4px 12px rgba(79, 70, 229, 0.25); }
    .footer { text-align: center; padding: 24px; font-size: 12px; color: #94A3B8; border-top: 1px solid #F1F5F9; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Bookwise</h1>
      <p>India's Trusted Local Services Marketplace</p>
      <div class="badge">${title}</div>
    </div>
    <div class="content">
      ${bodyContent}
      ${
        actionButton
          ? `<div style="text-align: center;"><a href="${actionButton.url}" class="btn">${actionButton.text}</a></div>`
          : ''
      }
    </div>
    <div class="footer">
      <p>&copy; ${new Date().getFullYear()} Bookwise Technologies Pvt. Ltd. Mumbai, Maharashtra, India.</p>
      <p>Need support? Reply to this email or visit our help center.</p>
    </div>
  </div>
</body>
</html>
  `.trim();
}

/**
 * Format IST Date Time
 */
function formatIST(dateStr: string | Date): string {
  const d = new Date(dateStr);
  return d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'full',
    timeStyle: 'short',
  });
}

// =============================================================================
// TEMPLATES
// =============================================================================

export async function sendBookingConfirmationEmail(params: {
  toEmail: string;
  customerName: string;
  bookingNumber: string;
  serviceTitle: string;
  providerName: string;
  startTs: string | Date;
  endTs: string | Date;
  customerAddress: string;
  totalAmount: number;
  bookingId: string;
  isPaid?: boolean;
}) {
  const istTime = formatIST(params.startTs);
  const subject = `Booking Confirmed: ${params.serviceTitle} (#${params.bookingNumber})`;
  const paymentLabel = params.isPaid ? 'Amount Paid' : 'Service Total (Pay on Service)';
  const paymentStatusNote = params.isPaid ? 'Paid online' : 'Payment due at service';

  const body = `
    <h2 style="font-size: 20px; margin-top: 0; color: #0F172A;">Hello ${params.customerName},</h2>
    <p>Your appointment has been confirmed! Your service professional is preparing for your visit.</p>
    
    <div class="card">
      <div class="card-row">
        <span class="card-label">Booking Reference</span>
        <span class="card-value">#${params.bookingNumber}</span>
      </div>
      <div class="card-row">
        <span class="card-label">Service</span>
        <span class="card-value">${params.serviceTitle}</span>
      </div>
      <div class="card-row">
        <span class="card-label">Provider</span>
        <span class="card-value">${params.providerName}</span>
      </div>
      <div class="card-row">
        <span class="card-label">Appointment Time</span>
        <span class="card-value">${istTime}</span>
      </div>
      <div class="card-row">
        <span class="card-label">Service Address</span>
        <span class="card-value">${params.customerAddress}</span>
      </div>
      <div class="card-row" style="margin-top: 8px; padding-top: 8px; border-top: 1px dashed #CBD5E1;">
        <span class="card-label">${paymentLabel}</span>
        <span class="card-value" style="color: #4F46E5; font-size: 16px;">₹${params.totalAmount.toLocaleString('en-IN')} (${paymentStatusNote})</span>
      </div>
    </div>

    <p style="font-size: 14px; color: #475569;">
      <strong>What's Next?</strong> You can chat directly with ${params.providerName} in your Bookwise dashboard if you need to provide gate codes or landmarks.
    </p>
  `;

  return sendEmail({
    to: params.toEmail,
    subject,
    html: wrapHtmlTemplate('Booking Confirmed', body, {
      text: 'View Booking & Chat',
      url: buildAppLink(`/bookings/${params.bookingId}`),
    }),
    text: `Booking Confirmed #${params.bookingNumber} for ${params.serviceTitle} on ${istTime}. Provider: ${params.providerName}. Total: ₹${params.totalAmount} (${paymentStatusNote}).`,
  });
}

export async function sendBookingCancellationEmail(params: {
  toEmail: string;
  recipientName: string;
  bookingNumber: string;
  serviceTitle: string;
  reason: string;
  refundAmount?: number;
  refundConfirmed?: boolean;
  cancelledByRole?: 'CUSTOMER' | 'PROVIDER' | 'ADMIN';
  actorName?: string;
}) {
  const actorDescriptor =
    params.cancelledByRole === 'PROVIDER'
      ? `the provider${params.actorName ? ` (${params.actorName})` : ''}`
      : params.cancelledByRole === 'ADMIN'
      ? 'an administrator'
      : params.cancelledByRole === 'CUSTOMER'
      ? `the customer${params.actorName ? ` (${params.actorName})` : ''}`
      : null;

  const subjectPrefix =
    params.cancelledByRole === 'PROVIDER'
      ? 'Booking Cancelled by Provider'
      : params.cancelledByRole === 'ADMIN'
      ? 'Booking Cancelled by Administrator'
      : 'Booking Cancelled';

  const subject = `${subjectPrefix}: #${params.bookingNumber} (${params.serviceTitle})`;

  const summaryHtml = actorDescriptor
    ? `Booking reference <strong>#${params.bookingNumber}</strong> for <strong>${params.serviceTitle}</strong> was cancelled by ${actorDescriptor}.`
    : `Booking reference <strong>#${params.bookingNumber}</strong> for <strong>${params.serviceTitle}</strong> has been cancelled.`;

  const summaryText = actorDescriptor
    ? `Booking #${params.bookingNumber} (${params.serviceTitle}) was cancelled by ${actorDescriptor}. Reason: ${params.reason}.`
    : `Booking #${params.bookingNumber} has been cancelled. Reason: ${params.reason}.`;

  const body = `
    <h2 style="font-size: 20px; margin-top: 0; color: #DC2626;">Booking Cancellation Notice</h2>
    <p>Dear ${params.recipientName},</p>
    <p>${summaryHtml}</p>
    
    <div class="card">
      <div class="card-row">
        <span class="card-label">Booking Reference</span>
        <span class="card-value">#${params.bookingNumber}</span>
      </div>
      ${
        actorDescriptor
          ? `
      <div class="card-row">
        <span class="card-label">Cancelled By</span>
        <span class="card-value">${
          params.cancelledByRole === 'PROVIDER'
            ? 'Provider'
            : params.cancelledByRole === 'ADMIN'
            ? 'Administrator'
            : 'Customer'
        }${params.actorName ? ` (${params.actorName})` : ''}</span>
      </div>
      `
          : ''
      }
      <div class="card-row">
        <span class="card-label">Cancellation Reason</span>
        <span class="card-value">${params.reason}</span>
      </div>
      ${
        params.refundAmount && params.refundConfirmed
          ? `
      <div class="card-row" style="margin-top: 8px; padding-top: 8px; border-top: 1px dashed #CBD5E1;">
        <span class="card-label">Refund Confirmed</span>
        <span class="card-value" style="color: #16A34A;">₹${params.refundAmount.toLocaleString('en-IN')}</span>
      </div>
      `
          : params.refundAmount
          ? `
      <div class="card-row" style="margin-top: 8px; padding-top: 8px; border-top: 1px dashed #CBD5E1;">
        <span class="card-label">Paid Amount Reference</span>
        <span class="card-value" style="color: #D97706;">₹${params.refundAmount.toLocaleString('en-IN')} (Refund pending manual/gateway confirmation)</span>
      </div>
      `
          : ''
      }
    </div>

    ${
      params.refundAmount && !params.refundConfirmed
        ? `<p style="font-size: 13px; color: #64748B;">Please check your booking details or contact support regarding refund eligibility for your paid booking.</p>`
        : ''
    }
  `;

  return sendEmail({
    to: params.toEmail,
    subject,
    html: wrapHtmlTemplate(subjectPrefix, body, {
      text: 'Browse Services',
      url: buildAppLink('/providers'),
    }),
    text: summaryText,
  });
}

export async function sendBookingRescheduledEmail(params: {
  toEmail: string;
  recipientName: string;
  bookingNumber: string;
  serviceTitle: string;
  oldStartTs: string | Date;
  newStartTs: string | Date;
  providerName: string;
  bookingId: string;
}) {
  const newIst = formatIST(params.newStartTs);
  const oldIst = formatIST(params.oldStartTs);
  const subject = `Booking Rescheduled: #${params.bookingNumber}`;

  const body = `
    <h2 style="font-size: 20px; margin-top: 0; color: #D97706;">Appointment Time Updated</h2>
    <p>Dear ${params.recipientName},</p>
    <p>Your appointment has been successfully rescheduled to a new slot with zero extra fee.</p>
    
    <div class="card">
      <div class="card-row">
        <span class="card-label">Booking Reference</span>
        <span class="card-value">#${params.bookingNumber}</span>
      </div>
      <div class="card-row">
        <span class="card-label">Service</span>
        <span class="card-value">${params.serviceTitle}</span>
      </div>
      <div class="card-row">
        <span class="card-label">Previous Time</span>
        <span class="card-value" style="text-decoration: line-through; color: #94A3B8;">${oldIst}</span>
      </div>
      <div class="card-row">
        <span class="card-label">New Time (IST)</span>
        <span class="card-value" style="color: #4F46E5; font-size: 15px;">${newIst}</span>
      </div>
    </div>
  `;

  return sendEmail({
    to: params.toEmail,
    subject,
    html: wrapHtmlTemplate('Booking Rescheduled', body, {
      text: 'View Rescheduled Booking',
      url: buildAppLink(`/bookings/${params.bookingId}`),
    }),
    text: `Booking #${params.bookingNumber} rescheduled to ${newIst}.`,
  });
}

export async function sendAppointmentReminderEmail(params: {
  toEmail: string;
  recipientName: string;
  bookingNumber: string;
  serviceTitle: string;
  startTs: string | Date;
  providerOrCustomerName: string;
  isProvider: boolean;
  address: string;
  bookingId: string;
  hoursUntil: number;
}) {
  const istTime = formatIST(params.startTs);
  const urgency = params.hoursUntil <= 2 ? 'Upcoming in 2 Hours' : 'Tomorrow Reminder';
  const subject = `Reminder: ${urgency} - ${params.serviceTitle} (#${params.bookingNumber})`;

  const body = `
    <h2 style="font-size: 20px; margin-top: 0; color: #4F46E5;">⏰ ${urgency}</h2>
    <p>Hello ${params.recipientName},</p>
    <p>This is a reminder for your upcoming local service appointment with <strong>${params.providerOrCustomerName}</strong>.</p>
    
    <div class="card">
      <div class="card-row">
        <span class="card-label">Service</span>
        <span class="card-value">${params.serviceTitle}</span>
      </div>
      <div class="card-row">
        <span class="card-label">Appointment Time</span>
        <span class="card-value" style="color: #4F46E5;">${istTime}</span>
      </div>
      <div class="card-row">
        <span class="card-label">Location Address</span>
        <span class="card-value">${params.address}</span>
      </div>
    </div>

    <p style="font-size: 14px; color: #475569;">
      Need to coordinate landmark details or timings? Use the in-app chat for live direct communication.
    </p>
  `;

  return sendEmail({
    to: params.toEmail,
    subject,
    html: wrapHtmlTemplate(urgency, body, {
      text: 'Open In-App Chat',
      url: buildAppLink(`/bookings/${params.bookingId}`),
    }),
    text: `Reminder: Appointment for ${params.serviceTitle} is scheduled on ${istTime} at ${params.address}.`,
  });
}

export async function sendNewMessageEmail(params: {
  toEmail: string;
  recipientName: string;
  senderName: string;
  bookingNumber: string;
  messageSnippet: string;
  bookingId: string;
}) {
  const subject = `New message from ${params.senderName} (#${params.bookingNumber})`;

  const body = `
    <h2 style="font-size: 20px; margin-top: 0; color: #0F172A;">💬 New Chat Message</h2>
    <p>Hello ${params.recipientName},</p>
    <p><strong>${params.senderName}</strong> sent you a message regarding booking <strong>#${params.bookingNumber}</strong>:</p>
    
    <div class="card" style="border-left: 4px solid #4F46E5; font-style: italic;">
      "${params.messageSnippet}"
    </div>
  `;

  const replyUrl = buildAppLink(`/bookings/${params.bookingId}`);

  return sendEmail({
    to: params.toEmail,
    subject,
    html: wrapHtmlTemplate('New Message', body, {
      text: 'Reply in Chat',
      url: replyUrl,
    }),
    text: `New message from ${params.senderName} for #${params.bookingNumber}: "${params.messageSnippet}". Reply at ${replyUrl}`,
  });
}

