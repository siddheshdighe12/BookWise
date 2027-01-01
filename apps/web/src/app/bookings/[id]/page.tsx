'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import {
  Calendar,
  Clock,
  MapPin,
  ShieldCheck,
  AlertCircle,
  RefreshCw,
  ChevronLeft,
  FileText,
  MessageSquare,
  User as UserIcon,
  Lock,
  Bell,
} from 'lucide-react';
import { Navbar } from '@/components/layout/navbar';
import { Footer } from '@/components/layout/footer';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { BookingChatModal } from '@/components/chat/booking-chat-modal';
import { ApiClient } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import { formatIstDate, formatIstDateTime, formatIstTimeRange } from '@/lib/dateTime';
import { formatCancellationActorLabel } from '@/lib/cancellationDisplay';

interface BookingDetail {
  id: string;
  bookingNumber: string;
  status: 'pending' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'expired';
  startTs: string;
  endTs: string;
  totalAmount: number | string;
  customerAddress: string;
  notes?: string | null;
  cancellationReason?: string | null;
  cancelledByRole?: 'CUSTOMER' | 'PROVIDER' | 'ADMIN' | null;
  cancelledByName?: string | null;
  createdAt: string;
  service: {
    id: string;
    title: string;
    description?: string | null;
    durationMinutes: number;
    price: number | string;
  };
  provider: {
    id: string;
    userId: string;
    businessName: string;
    address: string;
    city: string;
    ratingAverage: number;
  };
  customer?: {
    id: string;
    name: string;
    phone?: string | null;
    email?: string;
  };
  payment?: {
    id: string;
    status: string;
    amount: number | string;
    invoiceNumber?: string | null;
    razorpayPaymentId?: string | null;
  } | null;
}

function getStatusBadgeVariant(status: string) {
  switch (status) {
    case 'confirmed':
      return 'success';
    case 'pending':
      return 'warning';
    case 'in_progress':
      return 'brand';
    case 'cancelled':
    case 'expired':
      return 'destructive';
    case 'completed':
      return 'default';
    default:
      return 'default';
  }
}

function BookingDetailContent() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const bookingId = typeof params?.id === 'string' ? params.id : '';
  const reminderTag = searchParams.get('reminder');

  const { user, isAuthenticated, isLoading: isAuthLoading, checkSession } = useAuthStore();

  const [booking, setBooking] = React.useState<BookingDetail | null>(null);
  const [loading, setLoading] = React.useState<boolean>(true);
  const [errorState, setErrorState] = React.useState<{
    kind: 'not_found' | 'forbidden' | 'unavailable' | 'generic';
    message: string;
  } | null>(null);
  const [reloadNonce, setReloadNonce] = React.useState<number>(0);
  const [chatOpen, setChatOpen] = React.useState<boolean>(false);

  React.useEffect(() => {
    checkSession();
  }, [checkSession]);

  React.useEffect(() => {
    if (isAuthLoading) return;
    if (!isAuthenticated) {
      const redirectTarget = bookingId ? `/bookings/${bookingId}` : '/bookings';
      router.replace(`/auth/login?redirect=${encodeURIComponent(redirectTarget)}`);
      return;
    }

    let isMounted = true;
    async function loadBooking() {
      if (!bookingId) {
        setErrorState({ kind: 'not_found', message: 'Invalid booking reference.' });
        setLoading(false);
        return;
      }

      setLoading(true);
      setErrorState(null);

      try {
        const res = await ApiClient.get<BookingDetail>(`/bookings/${bookingId}`);
        if (!isMounted) return;

        if (res.success && res.data) {
          setBooking(res.data);
        } else {
          setBooking(null);
          const code = res.error?.code;
          if (code === 'FORBIDDEN' || code === 'UNAUTHORIZED') {
            setErrorState({
              kind: 'forbidden',
              message: 'You do not have permission to view this booking.',
            });
          } else if (code === 'NOT_FOUND') {
            setErrorState({
              kind: 'not_found',
              message: 'We could not find a booking matching this reference.',
            });
          } else if (code === 'DATABASE_UNAVAILABLE') {
            setErrorState({
              kind: 'unavailable',
              message: 'Booking details are temporarily unavailable. Please try again in a few moments.',
            });
          } else {
            setErrorState({
              kind: 'generic',
              message: res.error?.message || 'Unable to load booking details.',
            });
          }
        }
      } catch {
        if (isMounted) {
          setBooking(null);
          setErrorState({
            kind: 'unavailable',
            message: 'Unable to reach the booking service. Please check your connection and retry.',
          });
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadBooking();
    return () => {
      isMounted = false;
    };
  }, [bookingId, isAuthLoading, isAuthenticated, router, reloadNonce]);

  const backHref = user?.role === 'PROVIDER' ? '/dashboard/provider' : '/bookings';
  const backLabel = user?.role === 'PROVIDER' ? 'Back to Provider Hub' : 'Back to My Bookings';

  const isPaid = booking?.payment?.status === 'completed';
  const counterpartyName =
    user?.role === 'PROVIDER'
      ? booking?.customer?.name || 'Customer'
      : booking?.provider?.businessName || 'Provider';

  return (
    <div className="min-h-screen bg-[#F8F6F1] dark:bg-[#0E1624] flex flex-col justify-between overflow-x-clip">
      <Navbar />

      <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex-1 w-full">
        <div className="mb-5 flex items-center justify-between gap-3">
          <Link
            href={backHref}
            className="touch-target-min min-h-[44px] inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] dark:text-[#82978A] hover:text-[#17243A] dark:hover:text-[#F8F6F1]"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>{backLabel}</span>
          </Link>

          <Link
            href="/messages"
            className="text-xs font-semibold text-[#17243A] dark:text-[#E9A23B] hover:underline"
          >
            Messages Hub
          </Link>
        </div>

        {isAuthLoading || loading ? (
          <Card className="p-10 text-center bg-white dark:bg-[#141F30] border-[#E6E8EB] dark:border-[#1E2B40]">
            <div className="w-8 h-8 border-4 border-[#17243A] dark:border-[#E9A23B] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-xs font-semibold text-[#64748B] dark:text-[#82978A]">Loading booking details...</p>
          </Card>
        ) : errorState || !booking ? (
          <Card className="p-8 sm:p-10 text-center bg-white dark:bg-[#141F30] border-[#E6E8EB] dark:border-[#1E2B40]">
            {errorState?.kind === 'forbidden' ? (
              <Lock className="w-10 h-10 text-[#C94C4C] mx-auto mb-3" />
            ) : (
              <AlertCircle className="w-10 h-10 text-[#E9A23B] mx-auto mb-3" />
            )}
            <h1 className="font-heading font-bold text-lg text-[#17243A] dark:text-[#F8F6F1] mb-1">
              {errorState?.kind === 'forbidden'
                ? 'Access Denied'
                : errorState?.kind === 'unavailable'
                ? 'Service Temporarily Unavailable'
                : errorState?.kind === 'not_found'
                ? 'Booking Not Found'
                : 'Unable to Load Booking'}
            </h1>
            <p className="text-xs text-[#64748B] dark:text-[#82978A] max-w-sm mx-auto mb-6">
              {errorState?.message || 'This booking could not be loaded.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link href={backHref}>
                <Button variant="primary" size="sm" className="min-h-[44px] sm:min-h-0">
                  {backLabel}
                </Button>
              </Link>
              {(errorState?.kind === 'unavailable' || errorState?.kind === 'generic') && (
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
          <div className="space-y-5">
            {reminderTag && (
              <div className="p-3.5 rounded-2xl bg-[#E9A23B]/15 border border-[#E9A23B]/40 flex items-center gap-2.5 text-xs text-[#9A5E08] dark:text-[#E9A23B]">
                <Bell className="w-4 h-4 shrink-0" />
                <span>Upcoming appointment reminder — please verify your address and arrival window below.</span>
              </div>
            )}

            <Card className="p-5 sm:p-7 bg-white dark:bg-[#141F30] border-[#E6E8EB] dark:border-[#1E2B40] shadow-elevation-1 space-y-6">
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-[#E6E8EB] dark:border-[#1E2B40]">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold text-[#9A5E08] dark:text-[#E9A23B]">
                      #{booking.bookingNumber}
                    </span>
                    <Badge variant={getStatusBadgeVariant(booking.status) as any} size="sm">
                      {booking.status}
                    </Badge>
                  </div>
                  <h1 className="font-heading font-bold text-xl sm:text-2xl text-[#17243A] dark:text-[#F8F6F1] mt-1 tracking-tight">
                    {booking.service.title}
                  </h1>
                  <p className="text-xs text-[#64748B] dark:text-[#82978A] mt-0.5 tabular-nums">
                    {booking.service.durationMinutes}-minute service &bull; Booked on{' '}
                    {formatIstDateTime(booking.createdAt)}
                  </p>
                </div>

                <div className="text-left sm:text-right shrink-0">
                  <div className="text-xl font-extrabold text-[#17243A] dark:text-[#E9A23B] tabular-nums">
                    ₹{Number(booking.totalAmount).toLocaleString('en-IN')}
                  </div>
                  <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#82978A]">
                    {isPaid ? 'Paid Online' : 'Payment Pending / Pay on Service'}
                  </span>
                </div>
              </div>

              {/* Appointment & Location Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-2xl bg-[#F8F6F1] dark:bg-[#0E1624] border border-[#E6E8EB] dark:border-[#1E2B40] space-y-2">
                  <div className="font-bold text-[#17243A] dark:text-[#F8F6F1] flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-[#E9A23B]" />
                    <span>Appointment Schedule (IST)</span>
                  </div>
                  <div className="text-[#17243A] dark:text-[#F8F6F1] font-semibold">
                    {formatIstDate(booking.startTs)}
                  </div>
                  <div className="text-[#64748B] dark:text-[#82978A] flex items-center gap-1.5 tabular-nums">
                    <Clock className="w-3.5 h-3.5 text-[#E9A23B]" />
                    <span>{formatIstTimeRange(booking.startTs, booking.endTs)}</span>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-[#F8F6F1] dark:bg-[#0E1624] border border-[#E6E8EB] dark:border-[#1E2B40] space-y-2">
                  <div className="font-bold text-[#17243A] dark:text-[#F8F6F1] flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#25845A]" />
                    <span>Service Provider</span>
                  </div>
                  <div className="text-[#17243A] dark:text-[#F8F6F1] font-semibold">
                    {booking.provider.businessName}
                  </div>
                  <div className="text-[#64748B] dark:text-[#82978A]">
                    {booking.provider.address}, {booking.provider.city}
                  </div>
                  <Link
                    href={`/providers/${booking.provider.id}`}
                    className="inline-block text-[11px] font-semibold text-[#17243A] dark:text-[#E9A23B] hover:underline"
                  >
                    View Provider Profile &rarr;
                  </Link>
                </div>
              </div>

              {/* Service Address & Customer Info */}
              <div className="space-y-3 text-xs pt-2 border-t border-[#E6E8EB] dark:border-[#1E2B40]">
                <div className="flex items-start gap-2 text-[#475569] dark:text-[#CBD5E1]">
                  <MapPin className="w-4 h-4 text-[#E9A23B] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-[#17243A] dark:text-[#F8F6F1] block">
                      Service Address
                    </span>
                    <span>{booking.customerAddress}</span>
                  </div>
                </div>

                {booking.customer && (
                  <div className="flex items-start gap-2 text-[#475569] dark:text-[#CBD5E1]">
                    <UserIcon className="w-4 h-4 text-[#17243A] dark:text-[#E9A23B] shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold text-[#17243A] dark:text-[#F8F6F1] block">
                        Customer
                      </span>
                      <span>
                        {booking.customer.name}
                        {booking.customer.phone ? ` • ${booking.customer.phone}` : ''}
                      </span>
                    </div>
                  </div>
                )}

                {booking.notes && (
                  <div className="p-3 rounded-xl bg-[#F8F6F1] dark:bg-[#0E1624] border border-[#E6E8EB] dark:border-[#1E2B40] text-[#475569] dark:text-[#CBD5E1]">
                    <span className="font-semibold text-[#17243A] dark:text-[#F8F6F1]">Notes:</span>{' '}
                    {booking.notes}
                  </div>
                )}

                {(booking.status === 'cancelled' || booking.cancellationReason) && (
                  <div className="p-3 rounded-xl bg-[#C94C4C]/10 border border-[#C94C4C]/30 text-[#C94C4C] space-y-1">
                    <div className="font-semibold">
                      {formatCancellationActorLabel(booking.cancelledByRole) || 'Booking Cancelled'}
                      {booking.cancelledByName ? ` (${booking.cancelledByName})` : ''}
                    </div>
                    {booking.cancellationReason && (
                      <div>
                        <span className="font-semibold">Cancellation Reason:</span>{' '}
                        {booking.cancellationReason}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="pt-4 border-t border-[#E6E8EB] dark:border-[#1E2B40] flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {['pending', 'confirmed', 'in_progress', 'completed'].includes(booking.status) && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setChatOpen(true)}
                      leftIcon={<MessageSquare className="w-3.5 h-3.5 text-[#17243A] dark:text-[#E9A23B]" />}
                      className="min-h-[44px] sm:min-h-0 touch-manipulation"
                    >
                      Message {user?.role === 'PROVIDER' ? 'Customer' : 'Provider'}
                    </Button>
                  )}

                  {['confirmed', 'in_progress', 'completed'].includes(booking.status) && (
                    <Link href={`/bookings/${booking.id}/invoice`}>
                      <Button
                        variant="outline"
                        size="sm"
                        leftIcon={<FileText className="w-3.5 h-3.5 text-[#17243A] dark:text-[#E9A23B]" />}
                        className="min-h-[44px] sm:min-h-0 touch-manipulation"
                      >
                        View Receipt / Invoice
                      </Button>
                    </Link>
                  )}
                </div>

                <Link href={backHref}>
                  <Button variant="primary" size="sm" className="min-h-[44px] sm:min-h-0">
                    {backLabel}
                  </Button>
                </Link>
              </div>
            </Card>
          </div>
        )}
      </main>

      {booking && (
        <BookingChatModal
          isOpen={chatOpen}
          onClose={() => setChatOpen(false)}
          bookingId={booking.id}
          bookingNumber={booking.bookingNumber}
          counterpartyName={counterpartyName}
          serviceTitle={booking.service.title}
        />
      )}

      <Footer />
    </div>
  );
}

export default function BookingDetailPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen bg-[#F8F6F1] dark:bg-[#0E1624] flex items-center justify-center">
          <div className="w-8 h-8 border-4 border-[#17243A] dark:border-[#E9A23B] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <BookingDetailContent />
    </React.Suspense>
  );
}
