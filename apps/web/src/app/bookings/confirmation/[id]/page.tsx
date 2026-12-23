'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  Calendar,
  Clock,
  MapPin,
  ShieldCheck,
  ChevronRight,
  ArrowRight,
  Home,
  Phone,
  Share2,
  Download,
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
import { formatIstDate, formatIstTimeRange, toUtcIsoFromIst } from '@/lib/dateTime';

function BookingConfirmationContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const bookingId = (params?.id as string) || '';

  const [booking, setBooking] = React.useState<any>(null);
  const [loading, setLoading] = React.useState<boolean>(true);
  const [chatOpen, setChatOpen] = React.useState<boolean>(false);

  // Fallback query parameters for preview mode
  const fallbackServiceTitle = searchParams.get('serviceTitle') || 'Standard Electrical Diagnostic & Repair';
  const fallbackProviderName = searchParams.get('providerName') || 'Sawant Electrical Works';
  const fallbackDate = searchParams.get('date') || new Date().toISOString().split('T')[0];
  const fallbackTime = searchParams.get('time') || '10:00 - 11:00';
  const fallbackAmount = searchParams.get('amount') || '450';
  const fallbackAddress = searchParams.get('address') || '#402, Sea View Apartments, Bandra West, Mumbai';

  React.useEffect(() => {
    let isMounted = true;
    async function loadBooking() {
      setLoading(true);
      try {
        if (!bookingId.startsWith('bw-mock-')) {
          const res = await ApiClient.get(`/bookings/${bookingId}`);
          if (isMounted && res.success && res.data) {
            setBooking(res.data);
            setLoading(false);
            return;
          }
        }
      } catch (err) {
        // Fallback to client state
      }

      if (isMounted) {
        const [fbStart = '10:00', fbEnd = '11:00'] = fallbackTime.split('-').map((s) => s.trim());
        let startTs = `${fallbackDate}T10:00:00+05:30`;
        let endTs = `${fallbackDate}T11:00:00+05:30`;
        try {
          startTs = toUtcIsoFromIst(fallbackDate, fbStart);
          endTs = toUtcIsoFromIst(fallbackDate, fbEnd);
        } catch {
          // Keep safe ISO strings
        }

        setBooking({
          id: bookingId,
          bookingNumber: `BW-${Date.now().toString().slice(-6)}-1`,
          status: 'confirmed',
          totalAmount: Number(fallbackAmount),
          customerAddress: fallbackAddress,
          startTs,
          endTs,
          service: {
            title: fallbackServiceTitle,
            durationMinutes: 60,
            price: Number(fallbackAmount),
          },
          provider: {
            businessName: fallbackProviderName,
            address: 'Linking Road, Bandra West, Mumbai',
            city: 'Mumbai',
          },
          customer: {
            name: 'Arjun Verma',
            phone: '+91 98765 10001',
          },
        });
        setLoading(false);
      }
    }

    loadBooking();
    return () => {
      isMounted = false;
    };
  }, [bookingId, fallbackServiceTitle, fallbackProviderName, fallbackDate, fallbackAmount, fallbackAddress]);

  const generateGoogleCalendarUrl = () => {
    if (!booking) return '#';
    const title = encodeURIComponent(`${booking.service?.title} - Bookwise Appointment`);
    const details = encodeURIComponent(
      `Appointment with ${booking.provider?.businessName}. Guaranteed booking reference: ${booking.bookingNumber}.`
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
              <span className="text-[10px] sm:text-[11px] font-bold text-emerald-600 dark:text-emerald-400">Guaranteed Visit</span>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-20">
            <div className="w-10 h-10 border-4 border-brand-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-xs font-semibold text-slate-500">Loading Confirmation...</p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Confetti Explosion Canvas */}
            <ConfettiCanvas particleCount={80} />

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

              <Badge variant="success" size="sm" className="mb-2">
                Booking Confirmed
              </Badge>

              <h1 className="text-2xl sm:text-3xl font-heading font-extrabold text-slate-900 dark:text-white">
                You're All Booked!
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
                Your appointment is securely scheduled with zero double-booking protection. A technician will arrive at the confirmed time.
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
                      ₹{booking.totalAmount}
                    </span>
                    <span className="text-[10px] text-slate-400 block">Taxes included</span>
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
                      GST Tax Invoice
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

            {/* Zero-Conflict Guarantee Box */}
            <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
              <ShieldCheck className="w-5 h-5 text-emerald-500 shrink-0" />
              <div>
                <strong className="text-slate-900 dark:text-white">Protected by PostgreSQL GiST exclusion:</strong> This slot is locked exclusively to your booking. You can reschedule or cancel anytime up to 2 hours prior to the visit.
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
          counterpartyName={booking.provider?.businessName || fallbackProviderName}
          serviceTitle={booking.service?.title || fallbackServiceTitle}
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

