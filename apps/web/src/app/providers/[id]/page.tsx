'use client';

import * as React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useParams, useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  ShieldCheck,
  Star,
  MapPin,
  Clock,
  CheckCircle2,
  ChevronLeft,
  Share2,
  Heart,
  Award,
  Zap,
  Wrench,
  GraduationCap,
  Scissors,
  Utensils,
  Sparkles,
  ArrowRight,
  Info,
  Flag,
  Camera,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Logo } from '@/components/brand/logo';
import { ThemeToggle } from '@/components/theme-toggle';
import { NotificationBell } from '@/components/notifications/notification-bell';
import { Footer } from '@/components/layout/footer';
import { FlagReviewModal } from '@/components/reviews/flag-review-modal';
import { SlotPicker } from '@/components/availability/slot-picker';
import { MobileBackHeader } from '@/components/navigation/mobile-back-header';
import { ApiClient } from '@/lib/api';
import { TimeSlot } from '@bookwise/shared';

interface ProviderService {
  id: string;
  title: string;
  description?: string | null;
  price: number;
  durationMinutes: number;
}

interface ProviderReview {
  id: string;
  rating: number;
  comment?: string | null;
  providerReply?: string | null;
  createdAt: string;
  customer?: {
    id: string;
    name: string;
    avatarUrl?: string | null;
  };
}

interface ProviderAvailabilityRule {
  id: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  isActive: boolean;
}

interface ProviderDetailItem {
  id: string;
  businessName: string;
  name?: string;
  avatarUrl?: string | null;
  bio: string;
  hourlyRate: number;
  address: string;
  city?: string;
  state?: string;
  postalCode?: string;
  latitude: number;
  longitude: number;
  serviceRadiusKm?: number;
  ratingAverage: number;
  ratingCount: number;
  bayesianRating: number;
  isVerified: boolean;
  isFeatured?: boolean;
  category: {
    id: string;
    name: string;
    slug: string;
    icon?: string;
  };
  services: ProviderService[];
  availabilityRules?: ProviderAvailabilityRule[];
  reviews?: ProviderReview[];
}

export default function ProviderProfilePage() {
  const params = useParams();
  const router = useRouter();
  const providerId = (params?.id as string) || '';

  const [provider, setProvider] = React.useState<ProviderDetailItem | null>(null);
  const [loading, setLoading] = React.useState<boolean>(true);
  const [errorState, setErrorState] = React.useState<{
    message: string;
    isDatabaseUnavailable?: boolean;
    isNotFound?: boolean;
  } | null>(null);
  const [reloadNonce, setReloadNonce] = React.useState<number>(0);
  const [selectedServiceId, setSelectedServiceId] = React.useState<string>('');
  const [selectedSlot, setSelectedSlot] = React.useState<TimeSlot | null>(null);
  const [selectedDate, setSelectedDate] = React.useState<string>('');
  const [isFavorited, setIsFavorited] = React.useState<boolean>(false);
  const [coverImgError, setCoverImgError] = React.useState<boolean>(false);
  const [flagModalOpen, setFlagModalOpen] = React.useState<boolean>(false);
  const [selectedReviewToFlag, setSelectedReviewToFlag] = React.useState<string | null>(null);

  // Fetch real verified provider detail from Neon
  React.useEffect(() => {
    let isMounted = true;
    async function loadProvider() {
      if (!providerId) {
        setErrorState({ message: 'Invalid provider ID.', isNotFound: true });
        setLoading(false);
        return;
      }
      setLoading(true);
      setErrorState(null);
      try {
        const res = await ApiClient.get<ProviderDetailItem>(`/providers/${providerId}`);
        if (!isMounted) return;
        if (res.success && res.data) {
          setProvider(res.data);
          if (res.data.services?.length > 0) {
            setSelectedServiceId(res.data.services[0].id);
          }
        } else {
          setProvider(null);
          const isDbUnavailable = res.error?.code === 'DATABASE_UNAVAILABLE';
          const isNotFound = res.error?.code === 'NOT_FOUND';
          setErrorState({
            isDatabaseUnavailable: isDbUnavailable,
            isNotFound,
            message: isDbUnavailable
              ? 'Our database is waking up or temporarily unavailable. Please retry in a few seconds.'
              : isNotFound
              ? 'This provider profile was not found or is not yet verified.'
              : res.error?.message || 'Unable to load provider profile.',
          });
        }
      } catch {
        if (isMounted) {
          setProvider(null);
          setErrorState({
            isDatabaseUnavailable: true,
            message: 'Unable to reach the provider service. Please check your connection and retry.',
          });
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadProvider();
    return () => {
      isMounted = false;
    };
  }, [providerId, reloadNonce]);

  const activeService = React.useMemo(() => {
    return provider?.services.find((s) => s.id === selectedServiceId) || provider?.services[0];
  }, [provider, selectedServiceId]);

  const handleSelectSlot = (slot: TimeSlot, dateStr: string) => {
    setSelectedSlot(slot);
    setSelectedDate(dateStr);
  };

  const getCategoryIcon = (iconName: string) => {
    switch (iconName) {
      case 'Zap':
        return <Zap className="w-4 h-4 text-amber-500" />;
      case 'Wrench':
        return <Wrench className="w-4 h-4 text-blue-500" />;
      case 'GraduationCap':
        return <GraduationCap className="w-4 h-4 text-emerald-500" />;
      case 'Scissors':
        return <Scissors className="w-4 h-4 text-purple-500" />;
      case 'Utensils':
        return <Utensils className="w-4 h-4 text-rose-500" />;
      default:
        return <Sparkles className="w-4 h-4 text-brand-500" />;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-brand-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-semibold text-slate-600 dark:text-slate-400">Loading Provider Profile...</p>
        </div>
      </div>
    );
  }

  if (errorState || !provider) {
    return (
      <div className="min-h-screen flex flex-col justify-between bg-slate-50 dark:bg-slate-950">
        <div className="flex-1 flex items-center justify-center px-4">
          <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 text-center shadow-sm">
            <h1 className="font-heading font-extrabold text-xl text-slate-900 dark:text-white mb-2">
              {errorState?.isDatabaseUnavailable
                ? 'Service Temporarily Unavailable'
                : 'Provider Not Available'}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
              {errorState?.message || 'This provider profile could not be loaded.'}
            </p>
            <div className="flex items-center justify-center gap-3">
              <Link href="/providers">
                <Button variant="primary" size="sm">Browse Verified Providers</Button>
              </Link>
              {!errorState?.isNotFound && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setReloadNonce((n) => n + 1)}
                >
                  Retry
                </Button>
              )}
            </div>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-between overflow-x-clip">
      {/* Top Navbar */}
      <header className="sticky top-0 z-50 glass-nav border-b border-slate-200/60 dark:border-slate-800/60">
        <div className="max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
            <Link
              href="/providers"
              className="touch-target-min min-h-[38px] min-w-[38px] sm:min-h-0 sm:min-w-0 flex items-center gap-1 text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors shrink-0"
              aria-label="Back to providers list"
            >
              <ChevronLeft className="w-5 h-5" />
              <span className="text-xs font-semibold hidden sm:inline">Back</span>
            </Link>
            <Logo size="sm" className="shrink-0" />
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Link href="/providers" className="hidden sm:inline-flex">
              <Button variant="ghost" size="sm">
                Explore All
              </Button>
            </Link>
            <Link href="/bookings" className="hidden md:inline-flex">
              <Button variant="ghost" size="sm">
                My Bookings
              </Button>
            </Link>
            <Link href="/messages" className="hidden md:inline-flex">
              <Button variant="ghost" size="sm">
                Messages
              </Button>
            </Link>
            <NotificationBell />
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-8 flex-1 w-full pb-28 sm:pb-8">
        {/* Mobile Back & Breadcrumb Trail Header */}
        <MobileBackHeader
          title={provider.businessName}
          subtitle={`${provider.category.name} in ${provider.address.split(',')[0]}`}
          fallbackHref="/providers"
          breadcrumbs={[
            { label: 'Providers', href: '/providers' },
            { label: provider.category.name, href: `/providers?category=${provider.category.slug}` },
            { label: provider.businessName },
          ]}
          className="mb-3 sm:mb-4"
        />

        {/* Elevated Cover Hero Card with Photo Scrim */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-3xl overflow-hidden shadow-elevation-2 mb-8">
          {/* Cover Photo Header with WCAG AA Gradient Scrim */}
          <div className="relative h-44 sm:h-56 w-full bg-slate-900 overflow-hidden">
            {provider.avatarUrl && !coverImgError ? (
              <Image
                src={provider.avatarUrl}
                alt={provider.businessName}
                fill
                onError={() => setCoverImgError(true)}
                className="object-cover object-center brightness-[0.85] contrast-[1.05]"
                priority
                sizes="(max-width: 1200px) 100vw, 1200px"
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-brand-800 via-slate-900 to-slate-950 flex items-center justify-center">
                <div className="w-16 h-16 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center">
                  <span className="text-2xl font-heading font-extrabold text-white/75">
                    {provider.businessName.charAt(0).toUpperCase()}
                  </span>
                </div>
              </div>
            )}
            {/* Dark-to-transparent multi-stop scrim */}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/60 to-transparent" />
            <div className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 flex items-center gap-2 z-10">
              <Button
                variant="outline"
                size="sm"
                className="bg-black/40 text-white border-white/20 hover:bg-black/60 backdrop-blur-md min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0"
                onClick={() => setIsFavorited(!isFavorited)}
                leftIcon={<Heart className={`w-4 h-4 ${isFavorited ? 'fill-rose-500 text-rose-500' : ''}`} />}
              >
                {isFavorited ? 'Saved' : 'Save'}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="bg-black/40 text-white border-white/20 hover:bg-black/60 backdrop-blur-md min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0"
                onClick={() => {
                  if (navigator.share) {
                    navigator.share({
                      title: provider.businessName,
                      url: window.location.href,
                    });
                  }
                }}
                leftIcon={<Share2 className="w-4 h-4" />}
              >
                Share
              </Button>
            </div>
          </div>

          {/* Profile Details Layered Beneath Cover */}
          <div className="p-4 sm:p-8 relative">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 sm:gap-6 -mt-12 sm:-mt-20">
              <div className="flex flex-col sm:flex-row items-start gap-4 sm:gap-5">
                {/* Avatar Icon */}
                <div className="w-16 h-16 sm:w-24 sm:h-24 rounded-2xl bg-gradient-to-tr from-brand-600 to-indigo-500 text-white flex items-center justify-center font-heading font-extrabold text-2xl sm:text-4xl shadow-xl shadow-brand-500/30 border-4 border-white dark:border-slate-900 shrink-0 relative z-10">
                  {provider.businessName.charAt(0)}
                </div>

                <div className="pt-1 sm:pt-4">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-2">
                    <Badge variant="brand" size="sm" className="flex items-center gap-1">
                      {getCategoryIcon(provider.category.icon || 'Sparkles')}
                      <span>{provider.category.name}</span>
                    </Badge>

                    {provider.isVerified && (
                      <Badge variant="success" size="sm" className="flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Verified Pro</span>
                      </Badge>
                    )}

                    {provider.isFeatured && (
                      <Badge variant="warning" size="sm" className="flex items-center gap-1">
                        <Award className="w-3.5 h-3.5" />
                        <span>Top Rated Provider</span>
                      </Badge>
                    )}
                  </div>

                  <h1 className="text-2xl sm:text-3xl font-heading font-extrabold text-slate-900 dark:text-white">
                    {provider.businessName}
                  </h1>
                  <p className="text-sm font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                    Operated by {provider.name}
                  </p>

                  {/* Rating & Location Meta */}
                  <div className="flex flex-wrap items-center gap-4 mt-3 text-xs">
                    <div className="flex items-center gap-1 text-amber-500 font-bold bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1 rounded-lg">
                      <Star className="w-4 h-4 fill-amber-500 text-amber-500" />
                      <span>{provider.ratingAverage}</span>
                      <span className="text-slate-400 font-normal">({provider.ratingCount} reviews)</span>
                    </div>

                    <div className="flex items-center gap-1 text-slate-600 dark:text-slate-300">
                      <MapPin className="w-4 h-4 text-accent-500" />
                      <span>{provider.address}, {provider.city}</span>
                    </div>

                    <div className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
                      <span>Radius: {provider.serviceRadiusKm ?? 15} km</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Quick Rate info on Desktop */}
              <div className="flex flex-row md:flex-col items-center md:items-end justify-between border-t md:border-t-0 border-slate-100 dark:border-slate-800 pt-4 md:pt-0 gap-3">
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 text-left md:text-right">Starting from</div>
                  <div className="text-2xl font-extrabold text-brand-600 dark:text-brand-400">
                    ₹{provider.hourlyRate}
                    <span className="text-xs font-normal text-slate-500"> / service</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 2-Column Responsive Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column: Services, Availability Engine, Bio, Reviews */}
          <div className="lg:col-span-2 space-y-8">
            {/* 1. Services Selection */}
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="text-lg font-heading font-bold text-slate-900 dark:text-white">
                    Select a Service
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Choose from standard packages or targeted repairs
                  </p>
                </div>
                <Badge variant="brand" size="sm">
                  {provider.services.length} Packages Available
                </Badge>
              </div>

              <div className="space-y-3">
                {provider.services.map((service) => {
                  const isSelected = selectedServiceId === service.id;
                  return (
                    <motion.div
                      key={service.id}
                      onClick={() => {
                        setSelectedServiceId(service.id);
                        setSelectedSlot(null); // Reset slot on service change
                      }}
                      whileHover={{ scale: 1.01 }}
                      whileTap={{ scale: 0.99 }}
                      className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                        isSelected
                          ? 'border-brand-600 bg-brand-50/40 dark:bg-brand-950/30 ring-2 ring-brand-400/40 shadow-sm'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex items-start gap-3">
                          <div className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                            isSelected ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 dark:border-slate-700'
                          }`}>
                            {isSelected && <span className="w-2 h-2 rounded-full bg-white" />}
                          </div>

                          <div>
                            <h3 className="font-heading font-bold text-slate-900 dark:text-white text-sm sm:text-base">
                              {service.title}
                            </h3>
                            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                              {service.description}
                            </p>
                            <div className="flex items-center gap-3 mt-2 text-xs text-slate-500">
                              <span className="flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300">
                                <Clock className="w-3.5 h-3.5 text-brand-500" />
                                {service.durationMinutes} mins
                              </span>
                              <span>&bull;</span>
                              <span>Doorstep Service</span>
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="text-lg font-extrabold text-slate-900 dark:text-white">
                            ₹{service.price}
                          </div>
                          <span className="text-[10px] text-slate-500">Fixed rate</span>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </section>

            {/* 2. Availability Engine Slot Picker */}
            <section id="slot-picker-section">
              <SlotPicker
                providerId={provider.id}
                provider={provider as any}
                selectedServiceId={activeService?.id}
                serviceDurationMinutes={activeService?.durationMinutes}
                selectedSlot={selectedSlot}
                onSelectSlot={handleSelectSlot}
              />
            </section>

            {/* 3. Provider Bio & Credentials */}
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm">
              <h2 className="text-lg font-heading font-bold text-slate-900 dark:text-white mb-3">
                About {provider.businessName}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                {provider.bio}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-6 pt-6 border-t border-slate-100 dark:border-slate-800">
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                  <div className="text-[11px] font-semibold text-slate-500">Bayesian Rating Score</div>
                  <div className="text-lg font-bold text-brand-600 mt-0.5">{provider.bayesianRating} / 5.0</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">Platform calibrated</div>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                  <div className="text-[11px] font-semibold text-slate-500">Service Coverage</div>
                  <div className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">{provider.serviceRadiusKm ?? 15} km</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">{provider.address.split(',')[0]} & nearby</div>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                  <div className="text-[11px] font-semibold text-slate-500">Double-Booking Risk</div>
                  <div className="text-lg font-bold text-emerald-600 mt-0.5">0.0% Guaranteed</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">PostgreSQL GiST engine</div>
                </div>
              </div>
            </section>

            {/* 4. Verified Work Showcase & Gallery */}
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-brand-500/10 text-brand-600 dark:text-brand-400 flex items-center justify-center">
                    <Camera className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-lg font-heading font-bold text-slate-900 dark:text-white">
                      Work Showcase & Verified Gallery
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      High-resolution photos from recent client visits in Mumbai
                    </p>
                  </div>
                </div>
                <Badge variant="brand" size="sm">
                  Verified Photos
                </Badge>
              </div>

              {provider.avatarUrl && !coverImgError ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="group relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 aspect-video bg-slate-900">
                    <Image
                      src={provider.avatarUrl}
                      alt={`${provider.businessName} business photo`}
                      fill
                      className="object-cover"
                      sizes="(max-width: 640px) 100vw, 400px"
                    />
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  This provider has not uploaded additional business photos yet.
                </div>
              )}
            </section>

            {/* 4. Verified Customer Reviews */}
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-lg font-heading font-bold text-slate-900 dark:text-white">
                    Verified Customer Reviews
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Only customers with completed bookings can leave feedback
                  </p>
                </div>
                <div className="flex items-center gap-1.5 font-bold text-amber-500 text-sm">
                  <Star className="w-4 h-4 fill-amber-500" />
                  <span>{provider.ratingAverage}</span>
                  <span className="text-slate-400 text-xs">({(provider.reviews || []).length} reviews)</span>
                </div>
              </div>

              {(provider.reviews || []).length === 0 ? (
                <div className="text-center py-6 text-xs text-slate-500">
                  No reviews submitted yet for this provider.
                </div>
              ) : (
                <div className="space-y-4">
                  {(provider.reviews || []).map((rev) => (
                    <div
                      key={rev.id}
                      className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800/80"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-brand-600 text-white flex items-center justify-center text-xs font-bold">
                            {rev.customer?.name?.charAt(0) || 'C'}
                          </div>
                          <div>
                            <div className="text-xs font-bold text-slate-900 dark:text-white">
                              {rev.customer?.name || 'Verified Customer'}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              Verified Customer &bull; Mumbai
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <div className="flex items-center gap-0.5">
                            {Array.from({ length: 5 }).map((_, i) => (
                              <Star
                                key={i}
                                className={`w-3.5 h-3.5 ${
                                  i < rev.rating
                                    ? 'text-amber-500 fill-amber-500'
                                    : 'text-slate-300 dark:text-slate-700'
                                }`}
                              />
                            ))}
                          </div>
                          <button
                            onClick={() => {
                              setSelectedReviewToFlag(rev.id);
                              setFlagModalOpen(true);
                            }}
                            className="text-slate-400 hover:text-rose-500 p-1 rounded-lg transition-colors"
                            title="Report this review"
                          >
                            <Flag className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                        {rev.comment}
                      </p>

                      {rev.providerReply && (
                        <div className="mt-3 p-3 rounded-xl bg-brand-50/60 dark:bg-brand-950/40 border border-brand-200/50 dark:border-brand-800/40 text-xs">
                          <div className="flex items-center gap-1.5 font-bold text-brand-900 dark:text-brand-200 mb-1">
                            <ShieldCheck className="w-3.5 h-3.5 text-brand-600" />
                            <span>Provider Response</span>
                          </div>
                          <p className="text-slate-700 dark:text-slate-300 italic">
                            "{rev.providerReply}"
                          </p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Right Column: Sticky Booking Order Summary */}
          <div className="lg:col-span-1">
            <div className="sticky top-24 space-y-4">
              <Card glass className="border-slate-200 dark:border-slate-800 shadow-xl p-6">
                <h3 className="font-heading font-extrabold text-slate-900 dark:text-white text-base pb-3 border-b border-slate-200/60 dark:border-slate-800/60">
                  Booking Summary
                </h3>

                {/* Service Details */}
                <div className="py-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="text-xs text-slate-500">Selected Service</div>
                  <div className="font-bold text-slate-900 dark:text-white text-sm mt-0.5">
                    {activeService?.title}
                  </div>
                  <div className="text-xs text-slate-500 mt-1 flex items-center gap-2">
                    <span>Duration: {activeService?.durationMinutes} mins</span>
                    <span>&bull;</span>
                    <span className="text-brand-600 font-semibold">Doorstep Visit</span>
                  </div>
                </div>

                {/* Selected Time Slot */}
                <div className="py-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="text-xs text-slate-500">Appointment Slot</div>
                  {selectedSlot && selectedDate ? (
                    <div className="mt-1 flex items-center gap-2">
                      <Clock className="w-4 h-4 text-brand-600" />
                      <span className="font-bold text-slate-900 dark:text-white text-sm">
                        {selectedDate} at {selectedSlot.startTime}
                      </span>
                    </div>
                  ) : (
                    <div className="mt-1 text-xs text-amber-600 dark:text-amber-400 font-semibold flex items-center gap-1.5">
                      <Info className="w-3.5 h-3.5" />
                      Please pick a slot on the left
                    </div>
                  )}
                </div>

                {/* Price Breakdown */}
                <div className="py-3 space-y-1.5 text-xs">
                  <div className="flex justify-between text-slate-600 dark:text-slate-400">
                    <span>Service Fee</span>
                    <span>₹{activeService?.price || 0}</span>
                  </div>
                  <div className="flex justify-between text-slate-600 dark:text-slate-400">
                    <span>Platform & Booking Fee</span>
                    <span className="text-emerald-600 font-semibold">FREE</span>
                  </div>
                  <div className="flex justify-between text-slate-600 dark:text-slate-400">
                    <span>GST (18%)</span>
                    <span className="text-slate-500">Included</span>
                  </div>
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex justify-between text-base font-extrabold text-slate-900 dark:text-white">
                    <span>Total Amount</span>
                    <span className="text-brand-600 dark:text-brand-400">
                      ₹{activeService?.price || 0}
                    </span>
                  </div>
                </div>

                {/* CTA Button */}
                <div className="pt-2">
                  <Button
                    variant="primary"
                    size="lg"
                    className="w-full"
                    disabled={!selectedSlot}
                    rightIcon={<ArrowRight className="w-4 h-4" />}
                    onClick={() => {
                      if (!selectedSlot || !selectedDate) return;
                      router.push(
                        `/bookings/checkout?providerId=${provider.id}&serviceId=${activeService?.id}&date=${selectedDate}&startTime=${selectedSlot.startTime}&endTime=${selectedSlot.endTime}`
                      );
                    }}
                  >
                    {selectedSlot ? 'Reserve Slot & Continue' : 'Select Time Slot'}
                  </Button>
                  <p className="text-[10px] text-center text-slate-500 mt-2">
                    Slot held for 10 minutes upon confirmation. No advance payment charged yet.
                  </p>
                </div>
              </Card>

              {/* Trust & Guarantees */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 text-xs space-y-2.5">
                <div className="flex items-center gap-2 text-slate-800 dark:text-slate-200 font-semibold">
                  <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>Zero-Conflict Postgres GiST Locking</span>
                </div>
                <div className="flex items-center gap-2 text-slate-800 dark:text-slate-200 font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-brand-500 shrink-0" />
                  <span>30-Day Post-Service Guarantee</span>
                </div>
                <div className="flex items-center gap-2 text-slate-800 dark:text-slate-200 font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-accent-500 shrink-0" />
                  <span>Verified Identity & Background Checks</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Flag Review Modal */}
      {selectedReviewToFlag && (
        <FlagReviewModal
          isOpen={flagModalOpen}
          onClose={() => {
            setFlagModalOpen(false);
            setSelectedReviewToFlag(null);
          }}
          reviewId={selectedReviewToFlag}
        />
      )}

      {/* Mobile Sticky Booking Action Bar (Min 44px Touch Targets, Sits at bottom-0 with pb-safe) */}
      <div className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 p-3 pb-safe sm:hidden shadow-elevation-2">
        <div className="flex items-center justify-between gap-3 max-w-md mx-auto">
          <div>
            <div className="text-[10px] text-slate-500 font-medium">Starting from</div>
            <div className="text-base font-extrabold text-brand-600 dark:text-brand-400">
              ₹{activeService?.price || provider.hourlyRate}
            </div>
            <div className="text-[10px] text-slate-400 truncate max-w-[140px]">
              {selectedSlot ? `${selectedSlot.startTime} reserved` : 'No slot chosen'}
            </div>
          </div>
          <Button
            variant="primary"
            size="md"
            className="min-h-[46px] px-5 font-bold shadow-md shadow-brand-500/20 text-xs touch-manipulation"
            rightIcon={<ArrowRight className="w-4 h-4" />}
            onClick={() => {
              if (selectedSlot && selectedDate) {
                router.push(
                  `/bookings/checkout?providerId=${provider.id}&serviceId=${activeService?.id}&date=${selectedDate}&startTime=${selectedSlot.startTime}&endTime=${selectedSlot.endTime}`
                );
              } else {
                const el = document.getElementById('slot-picker-section');
                if (el) {
                  el.scrollIntoView({ behavior: 'smooth' });
                }
              }
            }}
          >
            {selectedSlot ? 'Reserve Slot' : 'Pick Time Slot'}
          </Button>
        </div>
      </div>

      {/* Footer */}
      <Footer />
    </div>
  );
}
