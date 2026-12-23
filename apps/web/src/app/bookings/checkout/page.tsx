'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShieldCheck,
  Clock,
  MapPin,
  Calendar,
  AlertCircle,
  ArrowRight,
  ChevronLeft,
  Lock,
  Phone,
  FileText,
  User,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ThemeToggle } from '@/components/theme-toggle';
import { Footer } from '@/components/layout/footer';
import { MobileBackHeader } from '@/components/navigation/mobile-back-header';
import { useAuthStore } from '@/stores/authStore';
import { useBookingsStore } from '@/stores/bookingsStore';
import { ProviderItem } from '@/lib/mockData';
import { MUMBAI_AREAS } from '@bookwise/shared';
import { ApiClient } from '@/lib/api';
import { toUtcIsoFromIst } from '@/lib/dateTime';

function formatApiError(error?: { message?: string; details?: Array<{ path?: string; message?: string }> }): string {
  if (!error) return 'Unable to confirm booking. Please verify your details and try again.';
  if (Array.isArray(error.details) && error.details.length > 0) {
    const detailMsgs = error.details
      .map((d) => (d.path ? `${d.path}: ${d.message}` : d.message))
      .filter(Boolean);
    if (detailMsgs.length > 0) {
      return detailMsgs.join(' • ');
    }
  }
  return error.message || 'Unable to confirm booking. Please verify your details and try again.';
}

function BookingCheckoutContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const providerId = searchParams.get('providerId') || '';
  const serviceId = searchParams.get('serviceId') || '';
  const dateStr = searchParams.get('date') || new Date().toISOString().split('T')[0];
  const startTime = searchParams.get('startTime') || '10:00';
  const endTime = searchParams.get('endTime') || '11:00';

  const { user, isAuthenticated, isLoading: isAuthLoading, checkSession } = useAuthStore();
  const fetchBookings = useBookingsStore((state) => state.fetchBookings);

  const [provider, setProvider] = React.useState<ProviderItem | null>(null);
  const [loadingProvider, setLoadingProvider] = React.useState<boolean>(true);
  const [providerError, setProviderError] = React.useState<string | null>(null);
  const [slotHoldId, setSlotHoldId] = React.useState<string | null>(null);
  const [loadingHold, setLoadingHold] = React.useState<boolean>(false);
  const [submitting, setSubmitting] = React.useState<boolean>(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  // 10-Minute Hold Countdown Timer (600 seconds)
  const [secondsRemaining, setSecondsRemaining] = React.useState<number>(600);

  // Address & Notes Form State
  const [selectedLocality, setSelectedLocality] = React.useState(MUMBAI_AREAS[0].name);
  const [flatBuilding, setFlatBuilding] = React.useState('#402, Sea View Apartments, Linking Road');
  const [pinCode, setPinCode] = React.useState(MUMBAI_AREAS[0].pin);
  const [phone, setPhone] = React.useState('+91 98765 10001');
  const [notes, setNotes] = React.useState('');

  // Load real provider and service details from backend API
  React.useEffect(() => {
    checkSession();
  }, [checkSession]);

  React.useEffect(() => {
    let isMounted = true;
    async function loadProvider() {
      if (!providerId) {
        if (isMounted) {
          setProvider(null);
          setProviderError('No provider selected. Please choose a service provider first.');
          setLoadingProvider(false);
        }
        return;
      }

      setLoadingProvider(true);
      setProviderError(null);
      try {
        const res = await ApiClient.get<ProviderItem>(`/providers/${providerId}`);
        if (isMounted) {
          if (res.success && res.data) {
            setProvider(res.data);
          } else {
            setProvider(null);
            setProviderError(res.error?.message || 'Selected provider or service is not available for booking.');
          }
        }
      } catch (err: any) {
        if (isMounted) {
          setProvider(null);
          setProviderError(err?.message || 'Unable to load provider details.');
        }
      } finally {
        if (isMounted) setLoadingProvider(false);
      }
    }

    loadProvider();
    return () => {
      isMounted = false;
    };
  }, [providerId]);

  const activeService = React.useMemo(() => {
    if (!provider?.services?.length) return undefined;
    return provider.services.find((s) => s.id === serviceId) || provider.services[0];
  }, [provider, serviceId]);

  // Request 10-Minute Slot Hold from API once provider, service, and auth are ready
  React.useEffect(() => {
    if (!provider?.id || !activeService?.id || isAuthLoading || !isAuthenticated) {
      return;
    }

    let isMounted = true;
    async function acquireHold() {
      setLoadingHold(true);
      try {
        const startTs = toUtcIsoFromIst(dateStr, startTime);
        const endTs = toUtcIsoFromIst(dateStr, endTime);

        const res = await ApiClient.post<{ holdId: string; expiresSeconds: number }>(
          '/bookings/hold',
          {
            providerId: provider!.id,
            serviceId: activeService!.id,
            startTs,
            endTs,
          }
        );

        if (isMounted) {
          if (res.success && res.data?.holdId) {
            setSlotHoldId(res.data.holdId);
            setSecondsRemaining(res.data.expiresSeconds || 600);
            setErrorMessage(null);
          } else {
            setSlotHoldId(null);
            if (res.error) {
              setErrorMessage(formatApiError(res.error));
            }
          }
        }
      } catch (err: any) {
        if (isMounted) {
          setSlotHoldId(null);
          setErrorMessage(err?.message || 'Unable to reserve time slot.');
        }
      } finally {
        if (isMounted) setLoadingHold(false);
      }
    }

    acquireHold();
    return () => {
      isMounted = false;
    };
  }, [provider?.id, activeService?.id, dateStr, startTime, endTime, isAuthLoading, isAuthenticated]);

  // Countdown timer loop
  React.useEffect(() => {
    if (secondsRemaining <= 0) return;
    const interval = setInterval(() => {
      setSecondsRemaining((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [secondsRemaining]);

  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    if (!provider || !activeService) {
      setErrorMessage('Provider or service details are missing.');
      return;
    }

    if (!isAuthenticated) {
      const currentPath = `/bookings/checkout?providerId=${provider.id}&serviceId=${activeService.id}&date=${dateStr}&startTime=${startTime}&endTime=${endTime}`;
      router.push(`/auth/login?redirect=${encodeURIComponent(currentPath)}`);
      return;
    }

    if (flatBuilding.trim().length < 5) {
      setErrorMessage('Please enter a complete flat, building, or street address (at least 5 characters).');
      return;
    }

    if (!/^\d{6}$/.test(pinCode.trim())) {
      setErrorMessage('Please enter a valid 6-digit Mumbai PIN code.');
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);

    const fullAddress = `${flatBuilding.trim()}, ${selectedLocality}, Mumbai, Maharashtra ${pinCode.trim()}`;

    try {
      const startTs = toUtcIsoFromIst(dateStr, startTime);
      const endTs = toUtcIsoFromIst(dateStr, endTime);

      const res = await ApiClient.post<any>('/bookings', {
        providerId: provider.id,
        serviceId: activeService.id,
        startTs,
        endTs,
        customerAddress: fullAddress,
        notes: notes.trim() || undefined,
        slotHoldId: slotHoldId || undefined,
      });

      if (res.success && res.data?.id) {
        // Refresh customer's bookings list immediately so "My Bookings" reflects the new booking
        await fetchBookings().catch(() => {});
        router.push(`/bookings/confirmation/${res.data.id}`);
      } else {
        setErrorMessage(formatApiError(res.error));
      }
    } catch (err: any) {
      setErrorMessage(
        err?.message || 'Unable to connect to the booking server. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingProvider) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
        <div className="flex flex-col items-center gap-2">
          <div className="w-8 h-8 border-3 border-brand-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-semibold text-slate-500">Loading provider and service details...</p>
        </div>
      </div>
    );
  }

  if (!provider || !activeService) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-between">
        <header className="sticky top-0 z-50 glass-nav border-b border-slate-200/60 dark:border-slate-800/60">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
            <Logo size="sm" />
            <ThemeToggle />
          </div>
        </header>
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto">
          <AlertCircle className="w-10 h-10 text-rose-500 mb-3" />
          <h2 className="text-lg font-heading font-bold text-slate-900 dark:text-white">
            Unable to Prepare Checkout
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 mb-6">
            {providerError || 'The requested provider or service could not be found.'}
          </p>
          <Link href="/providers">
            <Button variant="primary" size="md">
              Browse Available Providers
            </Button>
          </Link>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-between overflow-x-clip">
      {/* Header */}
      <header className="sticky top-0 z-50 glass-nav border-b border-slate-200/60 dark:border-slate-800/60">
        <div className="max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
            <Link
              href={`/providers/${provider.id}`}
              className="touch-target-min min-h-[38px] min-w-[38px] sm:min-h-0 sm:min-w-0 flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 shrink-0"
              aria-label="Back to provider details"
            >
              <ChevronLeft className="w-4 h-4" />
              <span className="hidden min-[375px]:inline">Back</span>
            </Link>
            <Logo size="sm" className="shrink-0" />
            <span className="text-xs font-bold text-slate-400 hidden md:inline">&bull;</span>
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300 hidden md:inline truncate">
              Zero-Conflict Checkout
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {/* Live 10-Minute Hold Indicator */}
            <div
              className={`flex items-center gap-1 sm:gap-2 px-2 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold border transition-colors whitespace-nowrap ${
                secondsRemaining > 120
                  ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                  : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800 animate-pulse'
              }`}
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>
                <span className="hidden sm:inline">Slot Held: </span>
                {formatTimer(secondsRemaining)}
              </span>
            </div>

            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Checkout Grid */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-8 flex-1 w-full">
        {/* Mobile Back Header & Desktop Breadcrumbs */}
        <MobileBackHeader
          title="Zero-Conflict Checkout"
          subtitle={`${activeService.title} • ${provider.businessName}`}
          fallbackHref={`/providers/${provider.id}`}
          breadcrumbs={[
            { label: 'Providers', href: '/providers' },
            { label: provider.businessName, href: `/providers/${provider.id}` },
            { label: 'Checkout' },
          ]}
          className="mb-3 sm:mb-4"
        />

        {/* 3-Step Animated Stepper */}
        <nav aria-label="Checkout Progress" className="mb-6 sm:mb-8 max-w-xl mx-auto">
          <div className="flex items-center justify-between relative px-2">
            <div className="absolute top-4 left-6 right-6 h-0.5 bg-slate-200 dark:bg-slate-800 -translate-y-1/2 -z-0" />
            <div className="absolute top-4 left-6 w-1/2 h-0.5 bg-brand-600 -translate-y-1/2 -z-0 transition-all duration-500" />

            {/* Step 1 */}
            <div className="flex flex-col items-center gap-1.5 relative z-10 text-center">
              <div className="w-8 h-8 rounded-full bg-brand-600 text-white flex items-center justify-center text-xs font-bold shadow-md shadow-brand-500/30">
                ✓
              </div>
              <span className="text-[10px] sm:text-[11px] font-bold text-slate-700 dark:text-slate-300">
                Service
              </span>
            </div>

            {/* Step 2 */}
            <div className="flex flex-col items-center gap-1.5 relative z-10 text-center">
              <div className="w-8 h-8 rounded-full bg-brand-600 text-white flex items-center justify-center text-xs font-bold ring-4 ring-brand-500/20 shadow-md shadow-brand-500/30">
                2
              </div>
              <span className="text-[10px] sm:text-[11px] font-bold text-brand-600 dark:text-brand-400">
                Address & Notes
              </span>
            </div>

            {/* Step 3 */}
            <div className="flex flex-col items-center gap-1.5 relative z-10 text-center">
              <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-500 flex items-center justify-center text-xs font-bold">
                3
              </div>
              <span className="text-[10px] sm:text-[11px] font-medium text-slate-400">
                Guaranteed Visit
              </span>
            </div>
          </div>
        </nav>

        <div className="mb-6">
          <h1 className="text-xl sm:text-3xl font-heading font-extrabold text-slate-900 dark:text-white">
            Confirm Your Service Booking
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Your appointment slot is temporarily reserved. Complete address details below to guarantee your booking.
          </p>
        </div>

        {/* Expired Slot Warning */}
        {secondsRemaining === 0 && (
          <div className="mb-6 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 flex items-center justify-between text-xs text-rose-700 dark:text-rose-300">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>Your 10-minute reserved slot has expired. The slot may now be claimed by other customers.</span>
            </div>
            <Link href={`/providers/${provider.id}`}>
              <Button variant="outline" size="sm">
                Pick a New Slot
              </Button>
            </Link>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Delivery Address & Instructions Form */}
          <div className="lg:col-span-7 space-y-6">
            <form onSubmit={handleConfirmBooking} id="booking-form" className="space-y-6">
              {/* Service Address Card */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-sm">
                <div className="flex items-center gap-2 pb-4 mb-4 border-b border-slate-100 dark:border-slate-800">
                  <div className="w-8 h-8 rounded-xl bg-brand-50 dark:bg-brand-950/60 text-brand-600 flex items-center justify-center">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="font-heading font-bold text-slate-900 dark:text-white text-base">
                      Service Address in Mumbai
                    </h2>
                    <p className="text-xs text-slate-500">
                      Where the technician will visit for this service appointment
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  {/* Quick Locality Selector */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Mumbai Locality / Area
                    </label>
                    <select
                      value={selectedLocality}
                      onChange={(e) => {
                        const loc = MUMBAI_AREAS.find((l) => l.name === e.target.value);
                        if (loc) {
                          setSelectedLocality(loc.name);
                          setPinCode(loc.pin);
                        }
                      }}
                      className="w-full h-11 px-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-base md:text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500 touch-manipulation"
                    >
                      {MUMBAI_AREAS.map((loc) => (
                        <option key={loc.name} value={loc.name}>
                          {loc.name} (PIN: {loc.pin})
                        </option>
                      ))}
                    </select>
                  </div>

                  <Input
                    label="Flat / House No. & Street Details"
                    placeholder="e.g. #304, Emerald Court, 12th Main Road"
                    value={flatBuilding}
                    onChange={(e) => setFlatBuilding(e.target.value)}
                    required
                  />

                  <div className="grid grid-cols-2 gap-3">
                    <Input
                      label="PIN Code"
                      value={pinCode}
                      onChange={(e) => setPinCode(e.target.value)}
                      required
                    />
                    <Input
                      label="City"
                      value="Mumbai, Maharashtra"
                      disabled
                    />
                  </div>
                </div>
              </div>

              {/* Contact & Special Notes Card */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-sm">
                <div className="flex items-center gap-2 pb-4 mb-4 border-b border-slate-100 dark:border-slate-800">
                  <div className="w-8 h-8 rounded-xl bg-accent-50 dark:bg-accent-950/60 text-accent-600 flex items-center justify-center">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="font-heading font-bold text-slate-900 dark:text-white text-base">
                      Contact Phone & Instructions
                    </h2>
                    <p className="text-xs text-slate-500">
                      The service pro will call this number prior to arrival
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  <Input
                    label="Contact Mobile Number (+91)"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                  />

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Special Instructions / Problem Description (Optional)
                    </label>
                    <textarea
                      rows={3}
                      placeholder="e.g. Please bring an extra 16A socket and call when you reach the security gate."
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-base md:text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500 touch-manipulation"
                    />
                  </div>
                </div>
              </div>
            </form>
          </div>

          {/* Right Column: Order Summary & Instant Checkout */}
          <div className="lg:col-span-5 sticky top-24 space-y-4">
            <Card glass className="border-slate-200 dark:border-slate-800 shadow-xl p-4 sm:p-6">
              <h3 className="font-heading font-extrabold text-slate-900 dark:text-white text-base pb-3 border-b border-slate-200/60 dark:border-slate-800/60">
                Order Summary
              </h3>

              {/* Provider Info */}
              <div className="py-3 border-b border-slate-100 dark:border-slate-800 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-brand-600 text-white font-extrabold flex items-center justify-center text-sm shrink-0">
                  {provider.businessName.charAt(0)}
                </div>
                <div>
                  <h4 className="font-heading font-bold text-slate-900 dark:text-white text-sm">
                    {provider.businessName}
                  </h4>
                  <span className="text-[11px] text-slate-500">{provider.category.name}</span>
                </div>
              </div>

              {/* Service & Time Breakdown */}
              <div className="py-3 border-b border-slate-100 dark:border-slate-800 space-y-2 text-xs">
                <div className="flex justify-between items-start">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {activeService.title}
                  </span>
                  <span className="font-extrabold text-slate-900 dark:text-white shrink-0 ml-2">
                    ₹{activeService.price}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-brand-500" />
                  <span>Duration: {activeService.durationMinutes} mins</span>
                </div>
                <div className="text-[11px] text-brand-700 dark:text-brand-300 font-semibold flex items-center gap-1.5 bg-brand-50/50 dark:bg-brand-950/30 p-2 rounded-xl">
                  <Calendar className="w-3.5 h-3.5 text-brand-600" />
                  <span>
                    {dateStr} &bull; {startTime} to {endTime} IST
                  </span>
                </div>
              </div>

              {/* Pricing Breakdown */}
              <div className="py-3 space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>Inspection & Service Fee</span>
                  <span>₹{activeService.price}</span>
                </div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>Platform & Convenience Fee</span>
                  <span className="text-emerald-600 font-bold">FREE</span>
                </div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>GST (18%)</span>
                  <span className="text-slate-500">Included</span>
                </div>
                <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 flex justify-between text-lg font-extrabold text-slate-900 dark:text-white">
                  <span>Total Amount</span>
                  <span className="text-brand-600 dark:text-brand-400">₹{activeService.price}</span>
                </div>
              </div>

              {/* Confirmation Button */}
              <div className="pt-3">
                {errorMessage && (
                  <div className="mb-3 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 text-xs font-medium text-rose-600 dark:text-rose-400 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMessage}</span>
                  </div>
                )}
                <Button
                  type="submit"
                  form="booking-form"
                  variant="primary"
                  size="lg"
                  className="w-full min-h-[48px] text-sm md:text-base font-bold touch-manipulation"
                  disabled={submitting || secondsRemaining === 0}
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                >
                  {submitting ? 'Confirming Booking...' : 'Confirm & Book Appointment'}
                </Button>

                <div className="flex items-center justify-center gap-1.5 text-[10px] text-slate-500 mt-2.5">
                  <Lock className="w-3 h-3 text-emerald-500" />
                  <span>Zero-Risk Booking &bull; Pay After Service or Online</span>
                </div>
              </div>
            </Card>

            {/* Guarantees Box */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 text-xs space-y-2">
              <div className="flex items-center gap-2 text-slate-800 dark:text-slate-200 font-semibold">
                <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>Zero Double-Booking Guarantee (GiST Locking)</span>
              </div>
              <div className="flex items-center gap-2 text-slate-800 dark:text-slate-200 font-semibold">
                <CheckCircle2 className="w-4 h-4 text-brand-500 shrink-0" />
                <span>30-Day Workmanship Warranty</span>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <Footer />
    </div>
  );
}

export default function BookingCheckoutPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
          <div className="flex flex-col items-center gap-2">
            <div className="w-8 h-8 border-3 border-brand-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-xs font-semibold text-slate-500">Securing Your Slot & Preparing Checkout...</p>
          </div>
        </div>
      }
    >
      <BookingCheckoutContent />
    </React.Suspense>
  );
}

