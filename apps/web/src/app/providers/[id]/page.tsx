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
import { CITY_CONFIG, TimeSlot } from '@bookwise/shared';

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
              ? 'This provider profile is temporarily unavailable. Please try again in a few moments.'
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
      <div className="min-h-screen flex items-center justify-center bg-[#F8F6F1] dark:bg-[#0E1624]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-[#17243A] dark:border-[#E9A23B] border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-semibold text-[#64748B] dark:text-[#82978A]">Loading Provider Profile...</p>
        </div>
      </div>
    );
  }

  if (errorState || !provider) {
    return (
      <div className="min-h-screen flex flex-col justify-between bg-[#F8F6F1] dark:bg-[#0E1624]">
        <div className="flex-1 flex items-center justify-center px-4">
          <div className="max-w-md w-full bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#1E2B40] rounded-3xl p-8 text-center shadow-elevation-1">
            <h1 className="font-heading font-bold text-xl text-[#17243A] dark:text-[#F8F6F1] mb-2">
              {errorState?.isDatabaseUnavailable
                ? 'Service Temporarily Unavailable'
                : 'Provider Not Available'}
            </h1>
            <p className="text-sm text-[#64748B] dark:text-[#82978A] mb-6">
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
    <div className="min-h-screen bg-[#F8F6F1] dark:bg-[#0E1624] flex flex-col justify-between overflow-x-clip">
      {/* Top Navbar */}
      <header className="sticky top-0 z-50 bg-white/95 dark:bg-[#0E1624]/95 backdrop-blur-md border-b border-[#E6E8EB] dark:border-[#1E2B40]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Link
              href="/providers"
              className="touch-target-min min-h-[38px] min-w-[38px] sm:min-h-0 sm:min-w-0 flex items-center gap-1 text-[#64748B] dark:text-[#82978A] hover:text-[#17243A] dark:hover:text-[#F8F6F1] transition-colors shrink-0"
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
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-8 flex-1 w-full pb-28 sm:pb-10">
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
        <div className="bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#1E2B40] rounded-2xl sm:rounded-3xl overflow-hidden shadow-elevation-1 mb-8">
          {/* Cover Photo Header */}
          <div className="relative h-44 sm:h-56 w-full bg-[#17243A] overflow-hidden">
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
              <div className="absolute inset-0 bg-gradient-to-br from-[#17243A] via-[#233B5D] to-[#0E1624] flex items-center justify-center">
                <div className="w-16 h-16 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center">
                  <span className="text-2xl font-heading font-extrabold text-[#F8F6F1]/85">
                    {provider.businessName.charAt(0).toUpperCase()}
                  </span>
                </div>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#17243A] via-[#17243A]/55 to-transparent" />
            <div className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 flex items-center gap-2 z-10">
              <Button
                variant="outline"
                size="sm"
                className="bg-[#17243A]/60 text-white border-white/25 hover:bg-[#17243A]/85 backdrop-blur-md min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0"
                onClick={() => setIsFavorited(!isFavorited)}
                leftIcon={<Heart className={`w-4 h-4 ${isFavorited ? 'fill-[#C94C4C] text-[#C94C4C]' : ''}`} />}
              >
                {isFavorited ? 'Saved' : 'Save'}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="bg-[#17243A]/60 text-white border-white/25 hover:bg-[#17243A]/85 backdrop-blur-md min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0"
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
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 sm:gap-6">
              <div className="flex flex-col sm:flex-row items-start gap-4 sm:gap-5">
                {/* Avatar Icon */}
                <div className="w-16 h-16 sm:w-24 sm:h-24 -mt-12 sm:-mt-16 rounded-2xl bg-[#17243A] text-[#F8F6F1] flex items-center justify-center font-heading font-extrabold text-2xl sm:text-4xl shadow-elevation-2 border-4 border-white dark:border-[#141F30] shrink-0 relative z-10">
                  {provider.businessName.charAt(0).toUpperCase()}
                </div>

                <div>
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

                  <h1 className="text-2xl sm:text-3xl font-heading font-bold text-[#17243A] dark:text-[#F8F6F1] tracking-tight">
                    {provider.businessName}
                  </h1>
                  {provider.name && provider.name !== provider.businessName && (
                    <p className="text-sm font-semibold text-[#64748B] dark:text-[#82978A] mt-0.5">
                      Operated by {provider.name}
                    </p>
                  )}

                  {/* Rating & Location Meta */}
                  <div className="flex flex-wrap items-center gap-3 sm:gap-4 mt-3 text-xs">
                    <div className="flex items-center gap-1 text-[#9A5E08] dark:text-[#E9A23B] font-bold bg-[#E9A23B]/15 px-2.5 py-1 rounded-lg tabular-nums">
                      <Star className="w-4 h-4 fill-[#E9A23B] text-[#E9A23B]" />
                      <span>{provider.ratingCount > 0 ? Number(provider.ratingAverage).toFixed(1) : 'New'}</span>
                      <span className="text-[#64748B] dark:text-[#82978A] font-normal">({provider.ratingCount} reviews)</span>
                    </div>

                    <div className="flex items-center gap-1 text-[#17243A] dark:text-[#F8F6F1] font-medium">
                      <MapPin className="w-4 h-4 text-[#E9A23B]" />
                      <span>{provider.address}{provider.city ? `, ${provider.city}` : ''}</span>
                    </div>

                    <div className="flex items-center gap-1 text-[#64748B] dark:text-[#82978A] tabular-nums">
                      <span>Radius: {provider.serviceRadiusKm ?? 15} km</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Quick Rate info on Desktop */}
              <div className="flex flex-row md:flex-col items-center md:items-end justify-between border-t md:border-t-0 border-[#E6E8EB] dark:border-[#1E2B40] pt-4 md:pt-0 gap-3 shrink-0">
                <div>
                  <div className="text-xs text-[#64748B] dark:text-[#82978A] text-left md:text-right">Starting from</div>
                  <div className="text-2xl font-extrabold text-[#17243A] dark:text-[#E9A23B] tabular-nums">
                    ₹{provider.hourlyRate}
                    <span className="text-xs font-normal text-[#64748B] dark:text-[#82978A]"> / service</span>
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
            <section className="bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#1E2B40] rounded-2xl sm:rounded-3xl p-5 sm:p-6 shadow-elevation-1">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                <div>
                  <h2 className="text-lg font-heading font-bold text-[#17243A] dark:text-[#F8F6F1]">
                    Select a Service
                  </h2>
                  <p className="text-xs text-[#64748B] dark:text-[#82978A]">
                    Choose from verified service offerings with upfront fixed pricing
                  </p>
                </div>
                <Badge variant="brand" size="sm">
                  {provider.services.length} Service{provider.services.length === 1 ? '' : 's'} Available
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
                        setSelectedSlot(null);
                      }}
                      whileHover={{ scale: 1.005 }}
                      whileTap={{ scale: 0.99 }}
                      className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                        isSelected
                          ? 'border-[#17243A] dark:border-[#E9A23B] bg-[#F8F6F1] dark:bg-[#0E1624] ring-1 ring-[#17243A]/20 dark:ring-[#E9A23B]/40 shadow-sm'
                          : 'border-[#E6E8EB] dark:border-[#1E2B40] bg-white dark:bg-[#141F30] hover:border-[#17243A]/40 dark:hover:border-[#E9A23B]/50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex items-start gap-3">
                          <div className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                            isSelected ? 'border-[#17243A] dark:border-[#E9A23B] bg-[#17243A] dark:bg-[#E9A23B] text-white dark:text-[#17243A]' : 'border-[#CBD5E1] dark:border-[#334155]'
                          }`}>
                            {isSelected && <span className="w-2 h-2 rounded-full bg-white dark:bg-[#17243A]" />}
                          </div>

                          <div>
                            <h3 className="font-heading font-bold text-[#17243A] dark:text-[#F8F6F1] text-sm sm:text-base">
                              {service.title}
                            </h3>
                            {service.description && (
                              <p className="text-xs text-[#64748B] dark:text-[#82978A] mt-1 leading-relaxed">
                                {service.description}
                              </p>
                            )}
                            <div className="flex items-center gap-3 mt-2 text-xs text-[#64748B] dark:text-[#82978A]">
                              <span className="flex items-center gap-1 font-semibold text-[#17243A] dark:text-[#F8F6F1] tabular-nums">
                                <Clock className="w-3.5 h-3.5 text-[#E9A23B]" />
                                {service.durationMinutes} mins
                              </span>
                              <span>&bull;</span>
                              <span>Doorstep Service</span>
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="text-lg font-extrabold text-[#17243A] dark:text-[#E9A23B] tabular-nums">
                            ₹{service.price}
                          </div>
                          <span className="text-[10px] text-[#64748B] dark:text-[#82978A]">Fixed rate</span>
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
                selectedServiceId={activeService?.id}
                serviceDurationMinutes={activeService?.durationMinutes}
                selectedSlot={selectedSlot}
                onSelectSlot={handleSelectSlot}
              />
            </section>

            {/* 3. Provider Bio & Credentials */}
            <section className="bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#1E2B40] rounded-2xl sm:rounded-3xl p-5 sm:p-6 shadow-elevation-1">
              <h2 className="text-lg font-heading font-bold text-[#17243A] dark:text-[#F8F6F1] mb-3">
                About {provider.businessName}
              </h2>
              <p className="text-sm text-[#475569] dark:text-[#CBD5E1] leading-relaxed whitespace-pre-line">
                {provider.bio}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-6 pt-6 border-t border-[#E6E8EB] dark:border-[#1E2B40]">
                <div className="p-3.5 rounded-2xl bg-[#F8F6F1] dark:bg-[#0E1624] border border-[#E6E8EB] dark:border-[#1E2B40]">
                  <div className="text-[11px] font-semibold text-[#64748B] dark:text-[#82978A]">Overall Rating</div>
                  <div className="text-lg font-bold text-[#17243A] dark:text-[#E9A23B] mt-0.5 tabular-nums">
                    {provider.ratingCount > 0 ? `${Number(provider.bayesianRating).toFixed(1)} / 5.0` : 'New'}
                  </div>
                  <div className="text-[10px] text-[#64748B] dark:text-[#82978A] mt-0.5">
                    {provider.ratingCount > 0 ? `From ${provider.ratingCount} verified review${provider.ratingCount === 1 ? '' : 's'}` : 'Awaiting first verified review'}
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#F8F6F1] dark:bg-[#0E1624] border border-[#E6E8EB] dark:border-[#1E2B40]">
                  <div className="text-[11px] font-semibold text-[#64748B] dark:text-[#82978A]">Service Coverage</div>
                  <div className="text-lg font-bold text-[#17243A] dark:text-[#F8F6F1] mt-0.5 tabular-nums">{provider.serviceRadiusKm ?? 15} km</div>
                  <div className="text-[10px] text-[#64748B] dark:text-[#82978A] mt-0.5">{provider.address.split(',')[0]} &amp; nearby</div>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#F8F6F1] dark:bg-[#0E1624] border border-[#E6E8EB] dark:border-[#1E2B40]">
                  <div className="text-[11px] font-semibold text-[#64748B] dark:text-[#82978A]">Booking Protection</div>
                  <div className="text-lg font-bold text-[#25845A] mt-0.5">No Double Bookings</div>
                  <div className="text-[10px] text-[#64748B] dark:text-[#82978A] mt-0.5">Time slot reserved for you</div>
                </div>
              </div>
            </section>

            {/* 4. Business Photo Showcase */}
            <section className="bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#1E2B40] rounded-2xl sm:rounded-3xl p-5 sm:p-6 shadow-elevation-1">
              <div className="flex items-center justify-between mb-4 gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-[#17243A]/5 dark:bg-white/10 text-[#17243A] dark:text-[#E9A23B] flex items-center justify-center shrink-0">
                    <Camera className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-lg font-heading font-bold text-[#17243A] dark:text-[#F8F6F1]">
                      Business Photo &amp; Showcase
                    </h2>
                    <p className="text-xs text-[#64748B] dark:text-[#82978A]">
                      Uploaded by the provider in {provider.city || CITY_CONFIG.name}
                    </p>
                  </div>
                </div>
                {provider.isVerified && (
                  <Badge variant="success" size="sm">
                    Verified Business
                  </Badge>
                )}
              </div>

              {provider.avatarUrl && !coverImgError ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="group relative rounded-2xl overflow-hidden border border-[#E6E8EB] dark:border-[#1E2B40] aspect-video bg-[#17243A]">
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
                <div className="rounded-2xl border border-dashed border-[#E6E8EB] dark:border-[#1E2B40] bg-[#F8F6F1] dark:bg-[#0E1624] p-6 text-center text-xs text-[#64748B] dark:text-[#82978A]">
                  This provider has not uploaded business photos yet.
                </div>
              )}
            </section>

            {/* 5. Verified Customer Reviews */}
            <section className="bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#1E2B40] rounded-2xl sm:rounded-3xl p-5 sm:p-6 shadow-elevation-1">
              <div className="flex items-center justify-between mb-6 gap-2">
                <div>
                  <h2 className="text-lg font-heading font-bold text-[#17243A] dark:text-[#F8F6F1]">
                    Verified Customer Reviews
                  </h2>
                  <p className="text-xs text-[#64748B] dark:text-[#82978A]">
                    Only customers with completed bookings can leave feedback
                  </p>
                </div>
                <div className="flex items-center gap-1.5 font-bold text-[#9A5E08] dark:text-[#E9A23B] text-sm tabular-nums shrink-0">
                  <Star className="w-4 h-4 fill-[#E9A23B] text-[#E9A23B]" />
                  <span>{provider.ratingCount > 0 ? Number(provider.ratingAverage).toFixed(1) : 'New'}</span>
                  <span className="text-[#64748B] dark:text-[#82978A] text-xs font-normal">({(provider.reviews || []).length})</span>
                </div>
              </div>

              {(provider.reviews || []).length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#E6E8EB] dark:border-[#1E2B40] bg-[#F8F6F1] dark:bg-[#0E1624] text-center py-6 px-4 text-xs text-[#64748B] dark:text-[#82978A]">
                  No reviews submitted yet for this provider.
                </div>
              ) : (
                <div className="space-y-4">
                  {(provider.reviews || []).map((rev) => (
                    <div
                      key={rev.id}
                      className="p-4 rounded-2xl bg-[#F8F6F1] dark:bg-[#0E1624] border border-[#E6E8EB] dark:border-[#1E2B40]"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-[#17243A] dark:bg-[#E9A23B] text-[#F8F6F1] dark:text-[#17243A] flex items-center justify-center text-xs font-bold">
                            {rev.customer?.name?.charAt(0).toUpperCase() || 'C'}
                          </div>
                          <div>
                            <div className="text-xs font-bold text-[#17243A] dark:text-[#F8F6F1]">
                              {rev.customer?.name || 'Verified Customer'}
                            </div>
                            <div className="text-[10px] text-[#64748B] dark:text-[#82978A]">
                              Verified Customer &bull; {provider.city || CITY_CONFIG.name}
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
                                    ? 'text-[#E9A23B] fill-[#E9A23B]'
                                    : 'text-[#CBD5E1] dark:text-[#334155]'
                                }`}
                              />
                            ))}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedReviewToFlag(rev.id);
                              setFlagModalOpen(true);
                            }}
                            className="text-[#64748B] hover:text-[#C94C4C] p-1 rounded-lg transition-colors"
                            title="Report this review"
                            aria-label="Report this review"
                          >
                            <Flag className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      {rev.comment && (
                        <p className="text-xs text-[#475569] dark:text-[#CBD5E1] leading-relaxed">
                          {rev.comment}
                        </p>
                      )}

                      {rev.providerReply && (
                        <div className="mt-3 p-3 rounded-xl bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#1E2B40] text-xs">
                          <div className="flex items-center gap-1.5 font-bold text-[#17243A] dark:text-[#F8F6F1] mb-1">
                            <ShieldCheck className="w-3.5 h-3.5 text-[#25845A]" />
                            <span>Provider Response</span>
                          </div>
                          <p className="text-[#475569] dark:text-[#CBD5E1] italic">
                            &ldquo;{rev.providerReply}&rdquo;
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
              <Card className="bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#1E2B40] shadow-elevation-2 p-6">
                <h3 className="font-heading font-bold text-[#17243A] dark:text-[#F8F6F1] text-base pb-3 border-b border-[#E6E8EB] dark:border-[#1E2B40]">
                  Booking Summary
                </h3>

                {/* Service Details */}
                <div className="py-3 border-b border-[#E6E8EB] dark:border-[#1E2B40]">
                  <div className="text-xs text-[#64748B] dark:text-[#82978A]">Selected Service</div>
                  <div className="font-bold text-[#17243A] dark:text-[#F8F6F1] text-sm mt-0.5">
                    {activeService?.title || 'Select a service package'}
                  </div>
                  {activeService && (
                    <div className="text-xs text-[#64748B] dark:text-[#82978A] mt-1 flex items-center gap-2 tabular-nums">
                      <span>Duration: {activeService.durationMinutes} mins</span>
                      <span>&bull;</span>
                      <span className="text-[#17243A] dark:text-[#E9A23B] font-semibold">Doorstep Visit</span>
                    </div>
                  )}
                </div>

                {/* Selected Time Slot */}
                <div className="py-3 border-b border-[#E6E8EB] dark:border-[#1E2B40]">
                  <div className="text-xs text-[#64748B] dark:text-[#82978A]">Appointment Slot</div>
                  {selectedSlot && selectedDate ? (
                    <div className="mt-1 flex items-center gap-2">
                      <Clock className="w-4 h-4 text-[#25845A]" />
                      <span className="font-bold text-[#17243A] dark:text-[#F8F6F1] text-sm tabular-nums">
                        {selectedDate} at {selectedSlot.startTime}
                      </span>
                    </div>
                  ) : (
                    <div className="mt-1 text-xs text-[#9A5E08] dark:text-[#E9A23B] font-semibold flex items-center gap-1.5">
                      <Info className="w-3.5 h-3.5" />
                      Please pick a slot on the left
                    </div>
                  )}
                </div>

                {/* Price Breakdown */}
                <div className="py-3 space-y-2 text-xs">
                  <div className="flex justify-between text-[#64748B] dark:text-[#82978A]">
                    <span>Service Fee</span>
                    <span className="tabular-nums font-medium text-[#17243A] dark:text-[#F8F6F1]">₹{activeService?.price || 0}</span>
                  </div>
                  <div className="flex justify-between text-[#64748B] dark:text-[#82978A]">
                    <span>Platform &amp; Booking Fee</span>
                    <span className="text-[#25845A] font-semibold">FREE</span>
                  </div>
                  <div className="pt-2.5 border-t border-[#E6E8EB] dark:border-[#1E2B40] flex justify-between text-base font-extrabold text-[#17243A] dark:text-[#F8F6F1]">
                    <span>Total Amount</span>
                    <span className="text-[#17243A] dark:text-[#E9A23B] tabular-nums">
                      ₹{activeService?.price || 0}
                    </span>
                  </div>
                </div>

                {/* CTA Button */}
                <div className="pt-2">
                  <Button
                    variant="amber"
                    size="lg"
                    className="w-full"
                    disabled={!selectedSlot || !activeService}
                    rightIcon={<ArrowRight className="w-4 h-4" />}
                    onClick={() => {
                      if (!selectedSlot || !selectedDate || !activeService) return;
                      router.push(
                        `/bookings/checkout?providerId=${provider.id}&serviceId=${activeService.id}&date=${selectedDate}&startTime=${selectedSlot.startTime}&endTime=${selectedSlot.endTime}`
                      );
                    }}
                  >
                    {selectedSlot ? 'Reserve Slot & Continue' : 'Select Time Slot'}
                  </Button>
                  <p className="text-[11px] text-center text-[#64748B] dark:text-[#82978A] mt-2.5">
                    Slot held for 10 minutes upon confirmation. Payment due at service completion.
                  </p>
                </div>
              </Card>

              {/* Trust & Booking Info */}
              <div className="bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#1E2B40] rounded-2xl p-4 text-xs space-y-2.5">
                <div className="flex items-center gap-2 text-[#17243A] dark:text-[#F8F6F1] font-semibold">
                  <ShieldCheck className="w-4 h-4 text-[#25845A] shrink-0" />
                  <span>No Double Bookings</span>
                </div>
                <div className="flex items-center gap-2 text-[#17243A] dark:text-[#F8F6F1] font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-[#17243A] dark:text-[#E9A23B] shrink-0" />
                  <span>Upfront Fixed Pricing</span>
                </div>
                <div className="flex items-center gap-2 text-[#17243A] dark:text-[#F8F6F1] font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-[#E9A23B] shrink-0" />
                  <span>Admin-Reviewed Service Provider</span>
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

      {/* Mobile Sticky Booking Action Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#0E1624]/95 backdrop-blur-md border-t border-[#E6E8EB] dark:border-[#1E2B40] p-3 pb-safe sm:hidden shadow-elevation-2">
        <div className="flex items-center justify-between gap-3 max-w-md mx-auto">
          <div>
            <div className="text-[10px] text-[#64748B] dark:text-[#82978A] font-medium">Starting from</div>
            <div className="text-base font-extrabold text-[#17243A] dark:text-[#E9A23B] tabular-nums">
              ₹{activeService?.price || provider.hourlyRate}
            </div>
            <div className="text-[10px] text-[#64748B] dark:text-[#82978A] truncate max-w-[150px] tabular-nums">
              {selectedSlot ? `${selectedSlot.startTime} reserved` : 'No slot chosen'}
            </div>
          </div>
          <Button
            variant="amber"
            size="md"
            className="min-h-[46px] px-5 font-bold text-xs touch-manipulation"
            rightIcon={<ArrowRight className="w-4 h-4" />}
            onClick={() => {
              if (selectedSlot && selectedDate && activeService) {
                router.push(
                  `/bookings/checkout?providerId=${provider.id}&serviceId=${activeService.id}&date=${selectedDate}&startTime=${selectedSlot.startTime}&endTime=${selectedSlot.endTime}`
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
