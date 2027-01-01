'use client';

import * as React from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Calendar,
  Clock,
  MapPin,
  CheckCircle2,
  AlertCircle,
  XCircle,
  RotateCcw,
  ChevronRight,
  ExternalLink,
  ShieldCheck,
  Plus,
  Search,
  CreditCard,
  FileText,
  MessageSquare,
  Star,
  RefreshCw,
  Eye,
} from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Modal } from '@/components/ui/modal';
import { Input } from '@/components/ui/input';
import { Tabs } from '@/components/ui/tabs';
import { ThemeToggle } from '@/components/theme-toggle';
import { NotificationBell } from '@/components/notifications/notification-bell';
import { BookingChatModal } from '@/components/chat/booking-chat-modal';
import { WriteReviewModal } from '@/components/reviews/write-review-modal';
import { Footer } from '@/components/layout/footer';
import { useAuthStore } from '@/stores/authStore';
import { useBookingsStore, BookingItem } from '@/stores/bookingsStore';
import { ApiClient } from '@/lib/api';
import { RazorpayCheckoutModal } from '@/components/payments/razorpay-checkout-modal';
import { TimeSlot } from '@bookwise/shared';
import {
  addMinutesToUtcIso,
  formatIstDate,
  formatIstDateTime,
  formatIstTimeRange,
  getIstDateString,
  toUtcIsoFromIst,
} from '@/lib/dateTime';
import { formatCancellationActorLabel, formatCancellationSummary } from '@/lib/cancellationDisplay';

const formatDateTime = formatIstDateTime;
const ONLINE_PAYMENTS_ENABLED = process.env.NEXT_PUBLIC_ENABLE_ONLINE_PAYMENTS === 'true';

export default function BookingsHubPage() {
  const { user, isAuthenticated, isLoading: isAuthLoading, checkSession } = useAuthStore();
  const { bookings, loading, error, fetchBookings, clearBookings, updateBookingLocal } = useBookingsStore();
  const [activeTab, setActiveTab] = React.useState<string>('upcoming');

  // Booking Detail Modal State
  const [detailModalOpen, setDetailModalOpen] = React.useState<boolean>(false);
  const [selectedBookingForDetail, setSelectedBookingForDetail] = React.useState<BookingItem | null>(null);

  // Cancellation Modal State
  const [cancelModalOpen, setCancelModalOpen] = React.useState<boolean>(false);
  const [selectedBookingForCancel, setSelectedBookingForCancel] = React.useState<BookingItem | null>(null);
  const [cancelReason, setCancelReason] = React.useState<string>('');
  const [cancelError, setCancelError] = React.useState<string | null>(null);
  const [cancelling, setCancelling] = React.useState<boolean>(false);

  // Reschedule Modal State
  const [rescheduleModalOpen, setRescheduleModalOpen] = React.useState<boolean>(false);
  const [selectedBookingForReschedule, setSelectedBookingForReschedule] = React.useState<BookingItem | null>(null);
  const [newDate, setNewDate] = React.useState<string>(() => getIstDateString());
  const [availableSlots, setAvailableSlots] = React.useState<TimeSlot[]>([]);
  const [slotsEmptyReason, setSlotsEmptyReason] = React.useState<string | null>(null);
  const [slotsLoading, setSlotsLoading] = React.useState<boolean>(false);
  const [slotsError, setSlotsError] = React.useState<string | null>(null);
  const [selectedRescheduleSlot, setSelectedRescheduleSlot] = React.useState<TimeSlot | null>(null);
  const [rescheduleReason, setRescheduleReason] = React.useState<string>('');
  const [rescheduleError, setRescheduleError] = React.useState<string | null>(null);
  const [rescheduling, setRescheduling] = React.useState<boolean>(false);
  const [slotsReloadNonce, setSlotsReloadNonce] = React.useState<number>(0);

  // Razorpay Payment Modal State
  const [payModalOpen, setPayModalOpen] = React.useState<boolean>(false);
  const [selectedBookingForPay, setSelectedBookingForPay] = React.useState<BookingItem | null>(null);

  // Chat Modal State
  const [chatModalOpen, setChatModalOpen] = React.useState<boolean>(false);
  const [selectedBookingForChat, setSelectedBookingForChat] = React.useState<BookingItem | null>(null);

  // Review Modal State
  const [reviewModalOpen, setReviewModalOpen] = React.useState<boolean>(false);
  const [selectedBookingForReview, setSelectedBookingForReview] = React.useState<BookingItem | null>(null);

  // Refund State
  const [refundingId, setRefundingId] = React.useState<string | null>(null);

  // Toast message
  const [toastMessage, setToastMessage] = React.useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handlePaymentSuccess = (paymentData: any) => {
    if (!selectedBookingForPay) return;
    updateBookingLocal(selectedBookingForPay.id, { status: 'confirmed' });
    setPayModalOpen(false);
    showToast(`Payment of ₹${paymentData.amount} captured via Razorpay! Invoice: ${paymentData.invoiceNumber}`);
    fetchBookings();
  };

  const handleRequestRefund = async (booking: BookingItem) => {
    setRefundingId(booking.id);
    try {
      const res = await ApiClient.post(`/payments/${booking.id}/refund`, {
        reason: 'Customer initiated cancellation refund',
      });
      if (res.success) {
        showToast('Refund processed back to your original payment method via Razorpay.');
        fetchBookings();
      } else {
        showToast(res.error?.message || 'Unable to process refund.');
      }
    } catch {
      showToast('Unable to process refund. Please try again.');
    } finally {
      setRefundingId(null);
    }
  };

  React.useEffect(() => {
    checkSession();
  }, [checkSession]);

  React.useEffect(() => {
    if (isAuthLoading) return;
    if (isAuthenticated) {
      fetchBookings();
    } else {
      clearBookings();
    }
  }, [isAuthLoading, isAuthenticated, fetchBookings, clearBookings]);

  React.useEffect(() => {
    const handleFocus = () => {
      if (isAuthenticated) {
        fetchBookings();
      }
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [isAuthenticated, fetchBookings]);

  // Allow Provider Hub or detail links to open the tested reschedule modal directly via ?reschedule=<id>
  const handledRescheduleParamRef = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (typeof window === 'undefined' || loading || bookings.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const rescheduleId = params.get('reschedule');
    if (!rescheduleId || handledRescheduleParamRef.current === rescheduleId) return;

    const target = bookings.find(
      (b) => b.id === rescheduleId && ['pending', 'confirmed'].includes(b.status)
    );
    if (target) {
      handledRescheduleParamRef.current = rescheduleId;
      setSelectedBookingForReschedule(target);
      setNewDate(getIstDateString(target.startTs));
      setRescheduleError(null);
      setRescheduleReason('');
      setRescheduleModalOpen(true);
    }
  }, [bookings, loading]);

  const filteredBookings = React.useMemo(() => {
    if (activeTab === 'upcoming') {
      return bookings.filter((b) => ['pending', 'confirmed', 'in_progress'].includes(b.status));
    }
    if (activeTab === 'completed') {
      return bookings.filter((b) => b.status === 'completed');
    }
    if (activeTab === 'cancelled') {
      return bookings.filter((b) => b.status === 'cancelled');
    }
    return bookings;
  }, [bookings, activeTab]);

  const upcomingReminderBooking = React.useMemo(() => {
    const now = Date.now();
    const in24Hours = now + 24 * 60 * 60 * 1000;
    return bookings.find((b) => {
      if (b.status !== 'confirmed') return false;
      const start = new Date(b.startTs).getTime();
      return start > now && start <= in24Hours;
    });
  }, [bookings]);

  // Fetch real available slots when reschedule modal is open
  React.useEffect(() => {
    if (!rescheduleModalOpen || !selectedBookingForReschedule || !newDate) return;
    let isMounted = true;
    async function loadAvailableSlots() {
      if (!selectedBookingForReschedule) return;
      setSlotsLoading(true);
      setSlotsError(null);
      setSlotsEmptyReason(null);
      setSelectedRescheduleSlot(null);
      try {
        const params = new URLSearchParams({
          date: newDate,
          serviceId: selectedBookingForReschedule.service.id,
          durationMinutes: String(selectedBookingForReschedule.service.durationMinutes || 60),
          excludeBookingId: selectedBookingForReschedule.id,
        });
        const res = await ApiClient.get<{
          date: string;
          isOpen: boolean;
          reason?: string;
          slots: TimeSlot[];
        }>(
          `/providers/${selectedBookingForReschedule.provider.id}/availability?${params.toString()}`
        );
        if (!isMounted) return;
        if (res.success && res.data && Array.isArray(res.data.slots)) {
          const openSlots = res.data.slots.filter((s) => s.isAvailable);
          setAvailableSlots(openSlots);
          if (openSlots.length === 0) {
            setSlotsEmptyReason(res.data.reason || null);
          }
        } else {
          setAvailableSlots([]);
          setSlotsError(res.error?.message || 'Unable to load available slots for this date.');
        }
      } catch {
        if (isMounted) {
          setAvailableSlots([]);
          setSlotsError('Unable to reach availability service. Please try again.');
        }
      } finally {
        if (isMounted) setSlotsLoading(false);
      }
    }
    loadAvailableSlots();
    return () => {
      isMounted = false;
    };
  }, [rescheduleModalOpen, selectedBookingForReschedule, newDate, slotsReloadNonce]);

  const handleCancelBooking = async () => {
    if (!selectedBookingForCancel || cancelling) return;
    const trimmedReason = cancelReason.trim();
    if (trimmedReason.length < 5) {
      setCancelError('Please provide a cancellation reason (at least 5 characters).');
      return;
    }

    setCancelling(true);
    setCancelError(null);

    try {
      const res = await ApiClient.post<{
        cancelledByRole?: 'CUSTOMER' | 'PROVIDER' | 'ADMIN';
        cancelledByName?: string;
      }>(`/bookings/${selectedBookingForCancel.id}/cancel`, {
        reason: trimmedReason,
      });
      if (res.success) {
        updateBookingLocal(selectedBookingForCancel.id, {
          status: 'cancelled',
          cancellationReason: trimmedReason,
          cancelledByRole: res.data?.cancelledByRole ?? null,
          cancelledByName: res.data?.cancelledByName ?? null,
        });
        showToast('Booking cancelled successfully.');
        setCancelModalOpen(false);
        setCancelReason('');
        fetchBookings();
      } else {
        setCancelError(res.error?.message || 'Unable to cancel booking.');
      }
    } catch {
      setCancelError('Unable to cancel booking. Please check your connection and try again.');
    } finally {
      setCancelling(false);
    }
  };

  const handleRescheduleBooking = async () => {
    if (!selectedBookingForReschedule || !selectedRescheduleSlot || rescheduling) return;
    setRescheduling(true);
    setRescheduleError(null);

    const durationMinutes = selectedBookingForReschedule.service?.durationMinutes || 60;
    const newStartTs = selectedRescheduleSlot.startIso
      ? new Date(selectedRescheduleSlot.startIso).toISOString()
      : toUtcIsoFromIst(newDate, selectedRescheduleSlot.startTime);
    const newEndTs = selectedRescheduleSlot.endIso
      ? new Date(selectedRescheduleSlot.endIso).toISOString()
      : addMinutesToUtcIso(newStartTs, durationMinutes);

    const defaultReason =
      user?.role === 'PROVIDER'
        ? 'Provider rescheduled appointment'
        : user?.role === 'ADMIN'
        ? 'Admin rescheduled appointment'
        : 'Customer requested reschedule';

    try {
      const res = await ApiClient.post(`/bookings/${selectedBookingForReschedule.id}/reschedule`, {
        newStartTs,
        newEndTs,
        reason: rescheduleReason.trim() || defaultReason,
      });
      if (res.success) {
        updateBookingLocal(selectedBookingForReschedule.id, {
          startTs: newStartTs,
          endTs: newEndTs,
        });
        showToast('Appointment rescheduled successfully!');
        setRescheduleModalOpen(false);
        setRescheduleReason('');
        setSelectedRescheduleSlot(null);
        fetchBookings();
      } else {
        setRescheduleError(res.error?.message || 'Unable to reschedule booking.');
      }
    } catch {
      setRescheduleError('Unable to reschedule booking. Please check your connection and try again.');
    } finally {
      setRescheduling(false);
    }
  };

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case 'confirmed':
        return 'success';
      case 'pending':
        return 'warning';
      case 'in_progress':
        return 'brand';
      case 'cancelled':
        return 'destructive';
      case 'completed':
        return 'default';
      default:
        return 'default';
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F6F1] dark:bg-[#0E1624] flex flex-col justify-between overflow-x-clip">
      {/* Top Navbar */}
      <header className="sticky top-0 z-50 bg-white/95 dark:bg-[#0E1624]/95 backdrop-blur-md border-b border-[#E6E8EB] dark:border-[#1E2B40]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Logo size="sm" className="shrink-0" />
            <Badge variant="brand" size="sm" className="hidden md:inline-flex shrink-0">
              Bookings Hub
            </Badge>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <Link href="/providers" className="hidden md:inline-flex">
              <Button variant="ghost" size="sm">
                Find Services
              </Button>
            </Link>
            <Link href="/messages" className="hidden md:inline-flex">
              <Button variant="ghost" size="sm">
                Messages
              </Button>
            </Link>
            <Link href="/providers" className="hidden sm:inline-flex">
              <Button variant="amber" size="sm" leftIcon={<Plus className="w-3.5 h-3.5" />}>
                Book New Service
              </Button>
            </Link>
            <Link
              href="/providers"
              aria-label="Book new service"
              className="sm:hidden inline-flex items-center justify-center w-9 h-9 min-[375px]:w-10 min-[375px]:h-10 rounded-xl bg-[#E9A23B] hover:bg-[#D68E28] text-[#17243A] shadow-sm shrink-0"
            >
              <Plus className="w-4 h-4" />
            </Link>
            <NotificationBell />
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Bookings Container */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 sm:pb-10 flex-1 w-full">
        {/* Toast Notification */}
        <AnimatePresence>
          {toastMessage && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="fixed top-20 inset-x-4 sm:inset-x-auto sm:right-6 z-50 p-3.5 sm:p-4 rounded-2xl bg-[#17243A] text-[#F8F6F1] dark:bg-[#F8F6F1] dark:text-[#17243A] shadow-elevation-2 flex items-center gap-2.5 text-xs font-bold max-w-sm sm:max-w-md"
            >
              <CheckCircle2 className="w-4 h-4 text-[#25845A]" />
              <span>{toastMessage}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Header Title */}
        <div className="mb-6">
          <h1 className="text-2xl sm:text-3xl font-heading font-bold text-[#17243A] dark:text-[#F8F6F1] tracking-tight">
            My Service Bookings
          </h1>
          <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#82978A] mt-1">
            Track upcoming doorstep visits, reschedule time slots, or view past service receipts.
          </p>
        </div>

        {/* Appointment Reminder Alert Banner */}
        {upcomingReminderBooking && (
          <div className="mb-6 p-4 sm:p-5 rounded-3xl bg-[#E9A23B]/10 dark:bg-[#E9A23B]/15 border border-[#E9A23B]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3.5">
              <div className="p-2.5 rounded-2xl bg-[#E9A23B] text-[#17243A] shadow-sm shrink-0">
                <Clock className="w-5 h-5 animate-pulse" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="font-bold text-xs sm:text-sm text-[#17243A] dark:text-[#F8F6F1]">
                    Upcoming Service Appointment Today / Tomorrow
                  </h4>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider bg-[#25845A]/15 text-[#25845A] px-2 py-0.5 rounded-full border border-[#25845A]/30">
                    Confirmed
                  </span>
                </div>
                <p className="text-xs text-[#475569] dark:text-[#CBD5E1] mt-0.5">
                  <strong>{upcomingReminderBooking.service.title}</strong> with{' '}
                  {upcomingReminderBooking.provider.businessName} on{' '}
                  {formatDateTime(upcomingReminderBooking.startTs)}.
                </p>
              </div>
            </div>
            <Button
              variant="amber"
              size="sm"
              onClick={() => {
                setSelectedBookingForChat(upcomingReminderBooking);
                setChatModalOpen(true);
              }}
              leftIcon={<MessageSquare className="w-3.5 h-3.5" />}
              className="shrink-0 self-start sm:self-auto font-bold min-h-[44px] touch-manipulation"
            >
              Chat with Provider
            </Button>
          </div>
        )}

        {/* Filter Tabs */}
        <div className="mb-6">
          <Tabs
            tabs={[
              { id: 'upcoming', label: 'Upcoming Visits' },
              { id: 'completed', label: 'Past Completed' },
              { id: 'cancelled', label: 'Cancelled' },
              { id: 'all', label: 'All Bookings' },
            ]}
            activeTab={activeTab}
            onChange={setActiveTab}
          />
        </div>

        {/* Bookings List */}
        {loading ? (
          <div className="text-center py-20">
            <div className="w-8 h-8 border-4 border-[#17243A] dark:border-[#E9A23B] border-t-transparent rounded-full animate-spin mx-auto mb-2" />
            <p className="text-xs text-[#64748B] dark:text-[#82978A]">Loading your bookings...</p>
          </div>
        ) : error ? (
          <div className="bg-white dark:bg-[#141F30] border border-[#E9A23B]/50 rounded-3xl p-10 text-center">
            <AlertCircle className="w-10 h-10 text-[#E9A23B] mx-auto mb-3" />
            <h3 className="font-heading font-bold text-[#17243A] dark:text-[#F8F6F1] text-base">
              Unable to Load Your Bookings
            </h3>
            <p className="text-xs text-[#64748B] dark:text-[#82978A] mt-1 max-w-sm mx-auto">
              {error}
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-4 min-h-[44px] sm:min-h-0"
              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
              onClick={() => fetchBookings()}
            >
              Retry
            </Button>
          </div>
        ) : filteredBookings.length === 0 ? (
          <div className="bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#1E2B40] rounded-3xl p-12 text-center shadow-elevation-1">
            <Calendar className="w-10 h-10 text-[#82978A] mx-auto mb-3" />
            <h3 className="font-heading font-bold text-[#17243A] dark:text-[#F8F6F1] text-base">
              No bookings found in this view
            </h3>
            <p className="text-xs text-[#64748B] dark:text-[#82978A] mt-1 max-w-sm mx-auto">
              You don&apos;t have any appointments matching this category. Need help with repairs or home services?
            </p>
            <Link href="/providers">
              <Button variant="amber" size="sm" className="mt-4">
                Explore Available Providers
              </Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredBookings.map((b) => (
              <Card
                key={b.id}
                className="p-5 sm:p-6 bg-white dark:bg-[#141F30] border-[#E6E8EB] dark:border-[#1E2B40] shadow-elevation-1 hover:shadow-elevation-2 transition-shadow"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E6E8EB] dark:border-[#1E2B40]">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#17243A] dark:bg-[#E9A23B] text-[#F8F6F1] dark:text-[#17243A] font-extrabold flex items-center justify-center text-sm shrink-0">
                      {b.provider.businessName.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-bold text-[#9A5E08] dark:text-[#E9A23B]">
                          {b.bookingNumber}
                        </span>
                        <Badge variant={getStatusBadgeVariant(b.status) as any} size="sm">
                          {b.status}
                        </Badge>
                      </div>
                      <h3 className="font-heading font-bold text-[#17243A] dark:text-[#F8F6F1] text-base mt-0.5">
                        {b.service.title}
                      </h3>
                    </div>
                  </div>

                  <div className="text-left sm:text-right shrink-0">
                    <div className="text-base font-extrabold text-[#17243A] dark:text-[#E9A23B] tabular-nums">
                      ₹{b.totalAmount}
                    </div>
                    <span className="text-[10px] text-[#64748B] dark:text-[#82978A]">Fixed Upfront Rate</span>
                  </div>
                </div>

                {/* Details Row */}
                <div className="py-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-1.5 text-[#17243A] dark:text-[#F8F6F1] font-semibold tabular-nums">
                      <Clock className="w-3.5 h-3.5 text-[#E9A23B] shrink-0" />
                      <span>
                        {formatIstDate(b.startTs)} &bull; {formatIstTimeRange(b.startTs, b.endTs)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-[#64748B] dark:text-[#82978A] min-w-0">
                      <MapPin className="w-3.5 h-3.5 text-[#E9A23B] shrink-0" />
                      <span className="truncate">{b.customerAddress}</span>
                    </div>
                  </div>

                  <div className="space-y-1 text-[#64748B] dark:text-[#82978A] sm:text-right">
                    <div>
                      Provider: <strong className="text-[#17243A] dark:text-[#F8F6F1]">{b.provider.businessName}</strong>
                    </div>
                    {b.notes && (
                      <div className="italic text-[11px] text-[#64748B] dark:text-[#82978A]">
                        Notes: &ldquo;{b.notes}&rdquo;
                      </div>
                    )}
                  </div>
                </div>

                {/* Actions Row */}
                <div className="pt-3 border-t border-[#E6E8EB] dark:border-[#1E2B40] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                    {b.status === 'pending' ? (
                      <span className="text-[#9A5E08] dark:text-[#E9A23B] flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" />
                        <span>Payment Pending &bull; Slot held safely</span>
                      </span>
                    ) : b.status === 'cancelled' ? (
                      <span className="text-[#C94C4C] flex items-center gap-1">
                        <XCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{formatCancellationSummary(b)}</span>
                      </span>
                    ) : (
                      <span className="text-[#25845A] flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Your appointment time is reserved for you.</span>
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* View Booking Details */}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setSelectedBookingForDetail(b);
                        setDetailModalOpen(true);
                      }}
                      leftIcon={<Eye className="w-3.5 h-3.5 text-[#64748B] dark:text-[#82978A]" />}
                      className="min-h-[44px] sm:min-h-0 touch-manipulation"
                    >
                      Details
                    </Button>

                    {/* Pay Online Button only when live online payments are enabled */}
                    {ONLINE_PAYMENTS_ENABLED && b.status === 'pending' && (
                      <Button
                        variant="amber"
                        size="sm"
                        onClick={() => {
                          setSelectedBookingForPay(b);
                          setPayModalOpen(true);
                        }}
                        leftIcon={<CreditCard className="w-3.5 h-3.5" />}
                        className="font-bold min-h-[44px] sm:min-h-0 touch-manipulation"
                      >
                        Pay Online (Razorpay / UPI)
                      </Button>
                    )}

                    {/* Receipt / Payment Invoice for Confirmed & Completed */}
                    {['confirmed', 'completed', 'in_progress'].includes(b.status) && (
                      <Link href={`/bookings/${b.id}/invoice`}>
                        <Button
                          variant="outline"
                          size="sm"
                          leftIcon={<FileText className="w-3.5 h-3.5 text-[#17243A] dark:text-[#E9A23B]" />}
                          className="min-h-[44px] sm:min-h-0 touch-manipulation"
                        >
                          {b.payment?.status === 'completed' ? 'Payment Receipt' : 'View Receipt'}
                        </Button>
                      </Link>
                    )}

                    {/* Write a Review for Completed Bookings */}
                    {b.status === 'completed' && (
                      <Button
                        variant="amber"
                        size="sm"
                        onClick={() => {
                          setSelectedBookingForReview(b);
                          setReviewModalOpen(true);
                        }}
                        leftIcon={<Star className="w-3.5 h-3.5 fill-[#17243A]" />}
                        className="font-bold min-h-[44px] sm:min-h-0 touch-manipulation"
                      >
                        Write Review
                      </Button>
                    )}

                    {/* Chat with Provider */}
                    {['pending', 'confirmed', 'in_progress', 'completed'].includes(b.status) && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedBookingForChat(b);
                          setChatModalOpen(true);
                        }}
                        leftIcon={<MessageSquare className="w-3.5 h-3.5 text-[#17243A] dark:text-[#E9A23B]" />}
                        className="min-h-[44px] sm:min-h-0 touch-manipulation"
                      >
                        Chat
                      </Button>
                    )}

                    {/* Reschedule Button */}
                    {['pending', 'confirmed'].includes(b.status) && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setSelectedBookingForReschedule(b);
                          setNewDate(getIstDateString(b.startTs));
                          setRescheduleError(null);
                          setRescheduleReason('');
                          setRescheduleModalOpen(true);
                        }}
                        leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                        className="min-h-[44px] sm:min-h-0 touch-manipulation"
                      >
                        Reschedule
                      </Button>
                    )}

                    {/* Cancel Button */}
                    {['pending', 'confirmed'].includes(b.status) && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setSelectedBookingForCancel(b);
                          setCancelError(null);
                          setCancelReason('');
                          setCancelModalOpen(true);
                        }}
                        className="text-[#C94C4C] hover:text-[#C94C4C] hover:bg-[#C94C4C]/10 min-h-[44px] sm:min-h-0 touch-manipulation"
                        leftIcon={<XCircle className="w-3.5 h-3.5" />}
                      >
                        Cancel
                      </Button>
                    )}

                    {/* Online Refund Action only when live gateway is enabled */}
                    {ONLINE_PAYMENTS_ENABLED && b.status === 'cancelled' && b.payment?.status === 'completed' && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleRequestRefund(b)}
                        disabled={refundingId === b.id}
                        leftIcon={<RotateCcw className="w-3.5 h-3.5 text-[#25845A]" />}
                        className="text-[#25845A] border-[#25845A]/30 hover:bg-[#25845A]/10"
                      >
                        {refundingId === b.id ? 'Processing...' : 'Request Refund'}
                      </Button>
                    )}
                    {!ONLINE_PAYMENTS_ENABLED && b.status === 'cancelled' && b.payment?.status === 'completed' && (
                      <span className="text-[11px] font-medium text-[#64748B] dark:text-[#82978A] px-2 py-1">
                        Online refunds are currently handled via support
                      </span>
                    )}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </main>

      {/* Booking Detail Modal */}
      <Modal
        isOpen={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        title={`Booking ${selectedBookingForDetail?.bookingNumber || ''}`}
      >
        {selectedBookingForDetail && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-[#E6E8EB] dark:border-[#1E2B40]">
              <div>
                <div className="font-bold text-sm text-[#17243A] dark:text-[#F8F6F1]">
                  {selectedBookingForDetail.service.title}
                </div>
                <div className="text-[#64748B] dark:text-[#82978A] mt-0.5">
                  {selectedBookingForDetail.provider.businessName} &bull;{' '}
                  {selectedBookingForDetail.service.durationMinutes} mins
                </div>
              </div>
              <Badge variant={getStatusBadgeVariant(selectedBookingForDetail.status) as any}>
                {selectedBookingForDetail.status}
              </Badge>
            </div>

            <div className="space-y-2 text-[#475569] dark:text-[#CBD5E1]">
              <div>
                <span className="font-semibold text-[#17243A] dark:text-[#F8F6F1]">Appointment (IST):</span>{' '}
                {formatIstDate(selectedBookingForDetail.startTs)} &bull;{' '}
                {formatIstTimeRange(selectedBookingForDetail.startTs, selectedBookingForDetail.endTs)}
              </div>
              <div>
                <span className="font-semibold text-[#17243A] dark:text-[#F8F6F1]">Service Address:</span>{' '}
                {selectedBookingForDetail.customerAddress}
              </div>
              <div>
                <span className="font-semibold text-[#17243A] dark:text-[#F8F6F1]">Provider Location:</span>{' '}
                {selectedBookingForDetail.provider.address}, {selectedBookingForDetail.provider.city}
              </div>
              <div>
                <span className="font-semibold text-[#17243A] dark:text-[#F8F6F1]">Booking Amount:</span>{' '}
                ₹{Number(selectedBookingForDetail.totalAmount).toLocaleString('en-IN')}
              </div>
              <div>
                <span className="font-semibold text-[#17243A] dark:text-[#F8F6F1]">Payment Status:</span>{' '}
                {selectedBookingForDetail.payment?.status
                  ? selectedBookingForDetail.payment.status.toUpperCase()
                  : 'Pay on Service / Pending Payment'}
              </div>
              {selectedBookingForDetail.notes && (
                <div>
                  <span className="font-semibold text-[#17243A] dark:text-[#F8F6F1]">Notes:</span>{' '}
                  {selectedBookingForDetail.notes}
                </div>
              )}
              {(selectedBookingForDetail.status === 'cancelled' || selectedBookingForDetail.cancellationReason) && (
                <div className="text-[#C94C4C] space-y-0.5">
                  {formatCancellationActorLabel(selectedBookingForDetail.cancelledByRole) && (
                    <div className="font-semibold">
                      {formatCancellationActorLabel(selectedBookingForDetail.cancelledByRole)}
                      {selectedBookingForDetail.cancelledByName
                        ? ` (${selectedBookingForDetail.cancelledByName})`
                        : ''}
                    </div>
                  )}
                  {selectedBookingForDetail.cancellationReason && (
                    <div>
                      <span className="font-semibold">Cancellation Reason:</span>{' '}
                      {selectedBookingForDetail.cancellationReason}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="pt-2 flex justify-end gap-2">
              {['confirmed', 'completed', 'in_progress'].includes(selectedBookingForDetail.status) && (
                <Link href={`/bookings/${selectedBookingForDetail.id}/invoice`}>
                  <Button variant="outline" size="sm">View Receipt / Invoice</Button>
                </Link>
              )}
              <Button variant="primary" size="sm" onClick={() => setDetailModalOpen(false)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Cancel Modal */}
      <Modal
        isOpen={cancelModalOpen}
        onClose={() => {
          if (!cancelling) setCancelModalOpen(false);
        }}
        title="Cancel Appointment"
      >
        <div className="space-y-4">
          <p className="text-xs text-[#64748B] dark:text-[#82978A] leading-relaxed">
            Are you sure you want to cancel booking{' '}
            <strong className="text-[#17243A] dark:text-[#F8F6F1]">
              {selectedBookingForCancel?.bookingNumber}
            </strong>? The slot will be returned to the provider&apos;s open availability.
          </p>

          <Input
            label="Reason for Cancellation (min. 5 characters)"
            placeholder="e.g. Change of plans, problem resolved earlier..."
            value={cancelReason}
            onChange={(e) => {
              setCancelReason(e.target.value);
              if (cancelError) setCancelError(null);
            }}
            required
          />

          {cancelError && (
            <div className="p-3 rounded-xl bg-[#C94C4C]/10 border border-[#C94C4C]/30 text-xs text-[#C94C4C]">
              {cancelError}
            </div>
          )}

          <div className="pt-3 flex flex-col-reverse sm:flex-row justify-end gap-2">
            <Button
              variant="ghost"
              disabled={cancelling}
              onClick={() => setCancelModalOpen(false)}
              className="min-h-[44px] touch-manipulation"
            >
              Keep Booking
            </Button>
            <Button
              variant="destructive"
              disabled={cancelling || cancelReason.trim().length < 5}
              onClick={handleCancelBooking}
              className="min-h-[44px] touch-manipulation"
            >
              {cancelling ? 'Cancelling...' : 'Confirm Cancellation'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Reschedule Modal */}
      <Modal
        isOpen={rescheduleModalOpen}
        onClose={() => {
          if (!rescheduling) setRescheduleModalOpen(false);
        }}
        title="Reschedule Appointment Slot"
      >
        <div className="space-y-4">
          <p className="text-xs text-[#64748B] dark:text-[#82978A]">
            Select a new date and available IST slot for{' '}
            <strong className="text-[#17243A] dark:text-[#F8F6F1]">{selectedBookingForReschedule?.service.title}</strong> (
            {selectedBookingForReschedule?.service.durationMinutes || 60} mins):
          </p>

          <Input
            label="New Date"
            type="date"
            min={getIstDateString()}
            value={newDate}
            onChange={(e) => {
              setNewDate(e.target.value);
              setRescheduleError(null);
            }}
            required
          />

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#17243A] dark:text-[#F8F6F1]">
              Available Time Slots (IST)
            </label>
            {slotsLoading ? (
              <div className="py-5 text-center text-xs text-[#64748B] dark:text-[#82978A] flex items-center justify-center gap-2">
                <div className="w-4 h-4 border-2 border-[#17243A] dark:border-[#E9A23B] border-t-transparent rounded-full animate-spin" />
                <span>Checking provider availability...</span>
              </div>
            ) : slotsError ? (
              <div className="p-3 rounded-xl bg-[#E9A23B]/15 border border-[#E9A23B]/40 text-[#9A5E08] dark:text-[#E9A23B] text-xs flex items-center justify-between gap-2">
                <span>{slotsError}</span>
                <button
                  type="button"
                  onClick={() => setSlotsReloadNonce((n) => n + 1)}
                  className="font-bold underline shrink-0"
                >
                  Retry
                </button>
              </div>
            ) : availableSlots.length === 0 ? (
              <div className="p-3 rounded-xl bg-[#F8F6F1] dark:bg-[#0E1624] border border-[#E6E8EB] dark:border-[#1E2B40] text-xs text-[#64748B] dark:text-[#82978A] text-center">
                {slotsEmptyReason
                  ? `${slotsEmptyReason}. Please select another date.`
                  : 'No open slots available on this date. Please select another date.'}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                {availableSlots.map((slot) => {
                  const isSelected = selectedRescheduleSlot?.startIso === slot.startIso;
                  return (
                    <button
                      key={slot.startIso}
                      type="button"
                      onClick={() => {
                        setSelectedRescheduleSlot(slot);
                        setRescheduleError(null);
                      }}
                      className={`px-3 py-2.5 rounded-xl text-xs font-semibold border transition-all min-h-[44px] tabular-nums ${
                        isSelected
                          ? 'bg-[#17243A] dark:bg-[#E9A23B] text-[#F8F6F1] dark:text-[#17243A] border-[#17243A] dark:border-[#E9A23B] shadow-sm'
                          : 'bg-white dark:bg-[#0E1624] text-[#17243A] dark:text-[#F8F6F1] border-[#E6E8EB] dark:border-[#1E2B40] hover:border-[#17243A] dark:hover:border-[#E9A23B]'
                      }`}
                    >
                      {formatIstTimeRange(slot.startIso, slot.endIso)}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <Input
            label="Reason for Reschedule (optional)"
            placeholder="e.g. Need an afternoon slot"
            value={rescheduleReason}
            onChange={(e) => setRescheduleReason(e.target.value)}
          />

          {rescheduleError && (
            <div className="p-3 rounded-xl bg-[#C94C4C]/10 border border-[#C94C4C]/30 text-xs text-[#C94C4C]">
              {rescheduleError}
            </div>
          )}

          <div className="p-3 rounded-xl bg-[#F8F6F1] dark:bg-[#0E1624] border border-[#E6E8EB] dark:border-[#1E2B40] text-[#17243A] dark:text-[#F8F6F1] text-xs flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#25845A] shrink-0" />
            <span>Only currently open times from your provider&apos;s schedule are shown.</span>
          </div>

          <div className="pt-3 flex flex-col-reverse sm:flex-row justify-end gap-2">
            <Button
              variant="ghost"
              disabled={rescheduling}
              onClick={() => setRescheduleModalOpen(false)}
              className="min-h-[44px] touch-manipulation"
            >
              Keep Current Time
            </Button>
            <Button
              variant="amber"
              disabled={rescheduling || !selectedRescheduleSlot}
              onClick={handleRescheduleBooking}
              className="min-h-[44px] touch-manipulation"
            >
              {rescheduling ? 'Rescheduling...' : 'Confirm Reschedule'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Razorpay Interactive Checkout Modal */}
      {selectedBookingForPay && (
        <RazorpayCheckoutModal
          isOpen={payModalOpen}
          onClose={() => setPayModalOpen(false)}
          bookingId={selectedBookingForPay.id}
          bookingNumber={selectedBookingForPay.bookingNumber}
          serviceTitle={selectedBookingForPay.service.title}
          providerName={selectedBookingForPay.provider.businessName}
          amount={selectedBookingForPay.totalAmount}
          onPaymentSuccess={handlePaymentSuccess}
        />
      )}

      {/* Booking Chat Modal */}
      {selectedBookingForChat && (
        <BookingChatModal
          isOpen={chatModalOpen}
          onClose={() => {
            setChatModalOpen(false);
            setSelectedBookingForChat(null);
          }}
          bookingId={selectedBookingForChat.id}
          bookingNumber={selectedBookingForChat.bookingNumber}
          counterpartyName={selectedBookingForChat.provider.businessName}
          serviceTitle={selectedBookingForChat.service.title}
        />
      )}

      {/* Customer Write Review Modal */}
      {selectedBookingForReview && (
        <WriteReviewModal
          isOpen={reviewModalOpen}
          onClose={() => {
            setReviewModalOpen(false);
            setSelectedBookingForReview(null);
          }}
          bookingId={selectedBookingForReview.id}
          providerName={selectedBookingForReview.provider.businessName}
          serviceTitle={selectedBookingForReview.service.title}
          onReviewSubmitted={(review) => {
            showToast('Thank you! Your verified review has been published.');
          }}
        />
      )}

      {/* Footer */}
      <Footer />
    </div>
  );
}
