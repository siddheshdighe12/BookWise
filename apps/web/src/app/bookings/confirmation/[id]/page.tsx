'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  Calendar,
  Clock,
  MapPin,
  ShieldCheck,
  AlertCircle,
  Lock,
  RefreshCw,
  ArrowRight,
  FileText,
  MessageSquare,
} from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { ThemeToggle } from '@/components/theme-toggle';
import { NotificationBell } from '@/components/notifications/notification-bell';
import { BookingChatModal } from '@/components/chat/booking-chat-modal';
import { Footer } from '@/components/layout/footer';
import { ConfettiCanvas } from '@/components/animation/confetti';
import { ApiClient } from '@/lib/api';
import { formatIstDate, formatIstTimeRange } from '@/lib/dateTime';

type ConfirmationErrorKind = 'not_found' | 'forbidden' | 'unavailable' | 'generic';

function BookingConfirmationContent() {
  const params = useParams();
  const bookingId = (params?.id as string) || '';

  const [booking, setBooking] = React.useState<any>(null);
  const [loading, setLoading] = React.useState<boolean>(true);
  const [errorState, setErrorState] = React.useState<{
    kind: ConfirmationErrorKind;
    message: string;
  } | null>(null);
  const [reloadNonce, setReloadNonce] = React.useState<number>(0);
  const [chatOpen, setChatOpen] = React.useState<boolean>(false);

  React.useEffect(() => {
    let isMounted = true;
    async function loadBooking() {
      if (!bookingId) {
        setErrorState({ kind: 'not_found', message: 'Booking reference is missing.' });
        setLoading(false);
        return;
      }

      setLoading(true);
      setErrorState(null);

      try {
        const res = await ApiClient.get<any>(`/bookings/${bookingId}`);
        if (!isMounted) return;

        if (res.success && res.data) {
          setBooking(res.data);
          setErrorState(null);
        } else {
          setBooking(null);
          const code = res.error?.code;
          if (code === 'FORBIDDEN' || code === 'UNAUTHORIZED') {
            setErrorState({
              kind: 'forbidden',
              message: 'You do not have permission to view this booking confirmation. Please sign in with the account that created it.',
            });
          } else if (code === 'NOT_FOUND') {
            setErrorState({
              kind: 'not_found',
              message: 'This booking could not be found.',
            });
          } else if (code === 'DATABASE_UNAVAILABLE' || code === 'NETWORK_ERROR' || code === 'SERVICE_UNAVAILABLE') {
            setErrorState({
              kind: 'unavailable',
              message: 'Booking confirmation is temporarily unavailable. Please try again in a few moments.',
            });
          } else {
            setErrorState({
              kind: 'generic',
              message: res.error?.message || 'Unable to load booking confirmation.',
            });
          }
        }
      } catch {
        if (isMounted) {
          setBooking(null);
          setErrorState({
            kind: 'unavailable',
            message: 'Unable to reach the booking service. Please check your connection and try again.',
          });
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    loadBooking();
    return () => {
      isMounted = false;
    };
  }, [bookingId, reloadNonce]);

  const generateGoogleCalendarUrl = () => {
    if (!booking) return '#';
    const title = encodeURIComponent(`${booking.service?.title} - Bookwise Appointment`);
    const details = encodeURIComponent(
      `Appointment with ${booking.provider?.businessName}. Booking reference: ${booking.bookingNumber}.`
    );
    const location = encodeURIComponent(booking.customerAddress || 'Mumbai');
    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&details=${details}&location=${location}`;
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-between overflow-x-clip">
      {/* Top Navbar */}
      <header className="sticky top-0 z-50 glass-nav border-b border-slate-200/60 dark:border-slate-800/60">
        <div className="max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
          <Logo size="sm" className="shrink-0" />
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <Link href="/bookings" className="hidden sm:inline-flex">
              <Button variant="ghost" size="sm">
                My Bookings
              </Button>
            </Link>
            <Link href="/messages" className="hidden sm:inline-flex">
              <Button variant="ghost" size="sm">
                Messages
              </Button>
            </Link>
            <NotificationBell />
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Confirmation Content */}
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-12 flex-1 w-full">
        {/* 3-Step Progress Stepper (All Completed) */}
        <div className="mb-6 sm:mb-8 max-w-xl mx-auto">
          <div className="flex items-center justify-between relative px-2">
            <div className="absolute top-4 left-6 right-6 h-0.5 bg-brand-600 -translate-y-1/2 -z-0" />

            {/* Step 1 */}
            <div className="flex flex-col items-center gap-1.5 relative z-10 text-center">
              <div className="w-8 h-8 rounded-full bg-brand-600 text-white flex items-center justify-center text-xs font-bold shadow-md shadow-brand-500/30">
                ✓
              </div>
              <span className="text-[10px] sm:text-[11px] font-bold text-slate-700 dark:text-slate-300">Service</span>
            </div>

            {/* Step 2 */}
            <div className="flex flex-col items-center gap-1.5 relative z-10 text-center">
              <div className="w-8 h-8 rounded-full bg-brand-600 text-white flex items-center justify-center text-xs font-bold shadow-md shadow-brand-500/30">
                ✓
              </div>
              <span className="text-[10px] sm:text-[11px] font-bold text-slate-700 dark:text-slate-300">Address & Notes</span>
            </div>

            {/* Step 3 */}
            <div className="flex flex-col items-center gap-1.5 relative z-10 text-center">
              <div className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center text-xs font-bold ring-4 ring-emerald-500/20 shadow-md shadow-emerald-500/30">
                ✓
              </div>
              <span className="text-[10px] sm:text-[11px] font-bold text-emerald-600 dark:text-emerald-400">Confirmed Visit</span>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-20">
            <div className="w-10 h-10 border-4 border-brand-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-xs font-semibold text-slate-500">Loading Confirmation...</p>
          </div>
        ) : errorState || !booking ? (
          <Card className="p-8 sm:p-10 text-center border-slate-200 dark:border-slate-800">
            {errorState?.kind === 'forbidden' ? (
              <Lock className="w-10 h-10 text-rose-500 mx-auto mb-3" />
            ) : (
              <AlertCircle className="w-10 h-10 text-amber-500 mx-auto mb-3" />
            )}
            <h1 className="font-heading font-extrabold text-lg text-slate-900 dark:text-white mb-1">
              {errorState?.kind === 'forbidden'
                ? 'Access Denied'
                : errorState?.kind === 'not_found'
                ? 'Booking Not Found'
                : 'Unable to Load Booking Confirmation'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto mb-6">
              {errorState?.message || 'Booking details could not be retrieved.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link href="/bookings">
                <Button variant="primary" size="sm" className="min-h-[44px] sm:min-h-0">
                  Go to My Bookings
                </Button>
              </Link>
              {errorState?.kind !== 'not_found' && (
                <Button
                  variant="outline"
                  size="sm"
                  className="min-h-[44px] sm:min-h-0"
                  leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                  onClick={() => setReloadNonce((n) => n + 1)}
                >
                  Retry
                </Button>
              )}
            </div>
          </Card>
        ) : (
          <div className="space-y-6">
            {/* Confetti Explosion Canvas */}
            {booking.status === 'confirmed' && <ConfettiCanvas particleCount={80} />}

            {/* Celebration Header Card */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-3xl p-6 sm:p-8 text-center shadow-lg relative overflow-hidden"
            >
              <div className="w-16 h-16 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto mb-4 shadow-sm">
                <CheckCircle2 className="w-8 h-8" />
              </div>

              <Badge
                variant={
                  booking.status === 'confirmed' || booking.status === 'completed'
                    ? 'success'
                    : booking.status === 'cancelled' || booking.status === 'expired'
                    ? 'destructive'
                    : 'warning'
                }
                size="sm"
                className="mb-2"
              >
                {booking.status === 'confirmed'
                  ? 'Booking Confirmed'
                  : booking.status === 'pending'
                  ? 'Booking Pending'
                  : booking.status === 'cancelled'
                  ? 'Booking Cancelled'
                  : booking.status}
              </Badge>

              <h1 className="text-2xl sm:text-3xl font-heading font-extrabold text-slate-900 dark:text-white">
                {booking.status === 'confirmed'
                  ? "You're All Booked!"
                  : booking.status === 'cancelled'
                  ? 'Booking Cancelled'
                  : 'Booking Details'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
                {booking.status === 'confirmed'
                  ? 'Your appointment time is reserved exclusively for you. Your provider is scheduled to arrive at the confirmed time.'
                  : booking.status === 'cancelled'
                  ? 'This booking has been cancelled and no longer reserves this time slot.'
                  : 'Review your current appointment and payment details below.'}
              </p>

              <div className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold text-slate-800 dark:text-slate-200">
                <span>Ref:</span>
                <span className="text-brand-600 dark:text-brand-400">{booking.bookingNumber}</span>
              </div>
            </motion.div>

            {/* Appointment Details Card */}
            <Card className="border-slate-200 dark:border-slate-800 p-4 sm:p-8 rounded-2xl sm:rounded-3xl shadow-sm">
              <h3 className="font-heading font-bold text-slate-900 dark:text-white text-base pb-3 border-b border-slate-100 dark:border-slate-800">
                Appointment Summary
              </h3>

              <div className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {/* Provider & Service */}
                <div className="py-4 flex justify-between items-start gap-4">
                  <div>
                    <span className="text-slate-400 text-[11px] block">Service</span>
                    <span className="font-bold text-slate-900 dark:text-white text-sm">
                      {booking.service?.title}
                    </span>
                    <span className="text-slate-500 block mt-0.5">
                      Provided by <strong>{booking.provider?.businessName}</strong>
                    </span>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="text-slate-400 text-[11px] block">Total Amount</span>
                    <span className="text-base font-extrabold text-brand-600 dark:text-brand-400">
                      ₹{Number(booking.totalAmount).toLocaleString('en-IN')}
                    </span>
                    <span className="text-[10px] text-slate-500 block">
                      {booking.payment?.status === 'completed'
                        ? 'Paid Online'
                        : booking.payment?.status === 'refunded'
                        ? 'Refunded'
                        : 'Payment Due at Service'}
                    </span>
                  </div>
                </div>

                {/* Date & Time */}
                <div className="py-4 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-brand-50 dark:bg-brand-950/60 text-brand-600 flex items-center justify-center shrink-0">
                    <Calendar className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-slate-400 text-[11px] block">Scheduled Time</span>
                    <span className="font-bold text-slate-900 dark:text-white text-sm">
                      {formatIstDate(booking.startTs)} &bull;{' '}
                      {formatIstTimeRange(booking.startTs, booking.endTs)}
                    </span>
                  </div>
                </div>

                {/* Delivery Address */}
                <div className="py-4 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-accent-50 dark:bg-accent-950/60 text-accent-600 flex items-center justify-center shrink-0">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-slate-400 text-[11px] block">Service Location</span>
                    <span className="font-bold text-slate-900 dark:text-white text-sm">
                      {booking.customerAddress}
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-6 mt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <a
                  href={generateGoogleCalendarUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full sm:w-auto"
                >
                  <Button variant="outline" size="sm" className="w-full sm:w-auto min-h-[44px] sm:min-h-0" leftIcon={<Calendar className="w-3.5 h-3.5" />}>
                    Add to Google Calendar
                  </Button>
                </a>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full sm:w-auto min-h-[44px] sm:min-h-0"
                    onClick={() => setChatOpen(true)}
                    leftIcon={<MessageSquare className="w-3.5 h-3.5 text-brand-600" />}
                  >
                    Chat with Provider
                  </Button>

                  <Link href={`/bookings/${booking.id}/invoice`} className="w-full sm:w-auto">
                    <Button variant="outline" size="sm" className="w-full sm:w-auto min-h-[44px] sm:min-h-0" leftIcon={<FileText className="w-3.5 h-3.5" />}>
                      {booking.payment?.status === 'completed' ? 'Payment Receipt' : 'View Receipt'}
                    </Button>
                  </Link>

                  <Link href="/bookings" className="w-full sm:w-auto">
                    <Button variant="primary" size="sm" className="w-full sm:w-auto min-h-[44px] sm:min-h-0" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
                      View My Bookings
                    </Button>
                  </Link>
                </div>
              </div>
            </Card>

            {/* Reserved Slot Info Box */}
            <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
              <ShieldCheck className="w-5 h-5 text-emerald-500 shrink-0" />
              <div>
                <strong className="text-slate-900 dark:text-white">No Double Bookings:</strong> Your appointment time is reserved for you. You can reschedule or cancel anytime up to 2 hours prior to the visit.
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Real-time Booking Chat Drawer/Modal */}
      {booking && (
        <BookingChatModal
          isOpen={chatOpen}
          onClose={() => setChatOpen(false)}
          bookingId={booking.id}
          bookingNumber={booking.bookingNumber}
          counterpartyName={booking.provider?.businessName || 'Service Provider'}
          serviceTitle={booking.service?.title || 'Booked Service'}
        />
      )}

      {/* Footer */}
      <Footer />
    </div>
  );
}

export default function BookingConfirmationPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
          <div className="flex flex-col items-center gap-2">
            <div className="w-8 h-8 border-3 border-brand-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-xs font-semibold text-slate-500">Loading Confirmation...</p>
          </div>
        </div>
      }
    >
      <BookingConfirmationContent />
    </React.Suspense>
  );
}

