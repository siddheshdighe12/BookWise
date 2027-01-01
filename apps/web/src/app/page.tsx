'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ShieldCheck,
  MapPin,
  ArrowRight,
  Calendar,
  Clock,
  Search,
  AlertCircle,
  Lock,
  MessageSquare,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import { Navbar } from '@/components/layout/navbar';
import { Footer } from '@/components/layout/footer';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { HomeCategoryCard } from '@/components/home/home-category-card';
import { HomeProviderCard } from '@/components/home/home-provider-card';
import { HowItWorksSteps } from '@/components/animation/how-it-works-steps';
import { TestimonialCarousel } from '@/components/cards/testimonial-carousel';
import { ApiClient } from '@/lib/api';
import { CITY_CONFIG } from '@bookwise/shared';

interface HomeCategoryItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  isPopular?: boolean;
}

interface HomeProviderItem {
  id: string;
  businessName: string;
  avatarUrl?: string | null;
  category?: { name: string; slug: string } | null;
  address?: string;
  city?: string;
  hourlyRate?: number | null;
  ratingAverage: number;
  ratingCount: number;
  bayesianRating: number;
  isVerified: boolean;
}

export default function HomePage() {
  const router = useRouter();

  // Search State: Service Query, Area in configured city, Date
  const [selectedLocality, setSelectedLocality] = React.useState(`All ${CITY_CONFIG.name}`);
  const [selectedDate, setSelectedDate] = React.useState<'today' | 'tomorrow' | 'custom'>('today');
  const [searchQuery, setSearchQuery] = React.useState('');

  // Live Categories from existing GET /api/v1/categories endpoint
  const [categories, setCategories] = React.useState<HomeCategoryItem[]>([]);
  const [isLoadingCategories, setIsLoadingCategories] = React.useState(true);
  const [categoriesError, setCategoriesError] = React.useState<string | null>(null);

  // Live Verified Providers from existing GET /api/v1/providers endpoint
  const [featuredProviders, setFeaturedProviders] = React.useState<HomeProviderItem[]>([]);
  const [verifiedProvidersTotal, setVerifiedProvidersTotal] = React.useState<number | null>(null);
  const [isLoadingProviders, setIsLoadingProviders] = React.useState(true);
  const [providersError, setProvidersError] = React.useState<string | null>(null);

  const [reloadNonce, setReloadNonce] = React.useState(0);

  React.useEffect(() => {
    let isMounted = true;

    async function loadHomepageData() {
      setIsLoadingCategories(true);
      setIsLoadingProviders(true);
      setCategoriesError(null);
      setProvidersError(null);

      const [catResult, provResult] = await Promise.allSettled([
        ApiClient.get<HomeCategoryItem[]>('/categories'),
        ApiClient.get<{ items: HomeProviderItem[]; total?: number }>(
          '/providers?limit=4&sortBy=top_rated'
        ),
      ]);

      if (!isMounted) return;

      if (catResult.status === 'fulfilled' && catResult.value.success && Array.isArray(catResult.value.data)) {
        setCategories(catResult.value.data);
      } else {
        setCategories([]);
        const err = catResult.status === 'fulfilled' ? catResult.value.error : undefined;
        setCategoriesError(
          err?.code === 'DATABASE_UNAVAILABLE'
            ? 'Service categories are temporarily unavailable. Please try again in a few moments.'
            : err?.message || 'Unable to load service categories right now.'
        );
      }
      setIsLoadingCategories(false);

      if (provResult.status === 'fulfilled' && provResult.value.success && provResult.value.data?.items) {
        setFeaturedProviders(provResult.value.data.items);
        setVerifiedProvidersTotal(
          typeof provResult.value.data.total === 'number'
            ? provResult.value.data.total
            : null
        );
      } else {
        setFeaturedProviders([]);
        setVerifiedProvidersTotal(null);
        const err = provResult.status === 'fulfilled' ? provResult.value.error : undefined;
        setProvidersError(
          err?.code === 'DATABASE_UNAVAILABLE'
            ? 'Provider listings are temporarily unavailable. Please try again in a few moments.'
            : err?.message || 'Unable to load verified providers right now.'
        );
      }
      setIsLoadingProviders(false);
    }

    loadHomepageData();
    return () => {
      isMounted = false;
    };
  }, [reloadNonce]);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (selectedLocality && !selectedLocality.startsWith('All ')) {
      params.set('locality', selectedLocality);
    }
    if (searchQuery.trim()) {
      params.set('q', searchQuery.trim());
    }
    if (selectedDate !== 'today') {
      params.set('date', selectedDate);
    }
    router.push(`/providers?${params.toString()}`);
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-[#F8F6F1] dark:bg-[#0D1522] text-[#202938] dark:text-[#F8F6F1] selection:bg-[#E9A23B] selection:text-[#17243A] transition-colors overflow-x-clip">
      <Navbar currentLocality={selectedLocality} onSelectLocality={setSelectedLocality} />

      <main className="flex-1 w-full overflow-x-clip">
        {/* ======================================================== */}
        {/* SECTION 1: EDITORIAL SPLIT HERO & REAL SEARCH BAR        */}
        {/* ======================================================== */}
        <section className="relative pt-10 pb-16 sm:pt-14 sm:pb-20 lg:pt-20 lg:pb-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Editorial Column */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#233B5D] text-xs font-semibold text-[#17243A] dark:text-[#F8F6F1] shadow-elevation-1">
                <ShieldCheck className="w-4 h-4 text-[#25845A]" />
                <span>
                  {CITY_CONFIG.name}, {CITY_CONFIG.state} &bull; Admin-Reviewed Home Services
                </span>
              </div>

              <h1 className="font-heading font-extrabold tracking-[-0.025em] text-[#17243A] dark:text-white text-[2.35rem] sm:text-5xl lg:text-[4.25rem] leading-[1.07]">
                Trusted help, booked for an exact time.
              </h1>

              <p className="text-base sm:text-lg text-[#566173] dark:text-[#A9B4C6] max-w-2xl leading-relaxed">
                Compare upfront rates, pick an open {CITY_CONFIG.timezone === 'Asia/Kolkata' ? 'IST' : 'local'} time slot, and book verified electricians, plumbers, tutors, and repair professionals across {CITY_CONFIG.name}.
              </p>

              {/* 3-Part Search Bar */}
              <form
                onSubmit={handleHeroSearch}
                className="bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#233B5D] p-2 sm:p-2.5 rounded-2xl shadow-elevation-2 grid grid-cols-1 md:grid-cols-2 xl:flex xl:flex-row items-stretch gap-2"
              >
                {/* Part 1: Service Query */}
                <div className="w-full xl:flex-1 min-w-0 min-h-[54px] flex items-center gap-2 px-3 py-2 rounded-xl bg-[#F8F6F1] dark:bg-[#0D1522] border border-[#E6E8EB] dark:border-[#233B5D]">
                  <Search className="w-4 h-4 text-[#233B5D] dark:text-[#E9A23B] shrink-0" />
                  <div className="text-left w-full min-w-0">
                    <label
                      htmlFor="hero-service-query"
                      className="block text-[11px] font-semibold uppercase tracking-wider text-[#687385] dark:text-[#A9B4C6] leading-none mb-1 whitespace-nowrap"
                    >
                      What service?
                    </label>
                    <input
                      id="hero-service-query"
                      type="text"
                      placeholder="Electrician, Plumber, Tutor..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full bg-transparent text-base md:text-sm font-semibold text-[#202938] dark:text-white placeholder-[#687385] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Part 2: Supported Localities from CITY_CONFIG */}
                <div className="w-full xl:w-[196px] shrink-0 min-h-[54px] flex items-center gap-2 px-3 py-2 rounded-xl bg-[#F8F6F1] dark:bg-[#0D1522] border border-[#E6E8EB] dark:border-[#233B5D]">
                  <MapPin className="w-4 h-4 text-[#E9A23B] shrink-0" />
                  <div className="text-left w-full min-w-0">
                    <label
                      htmlFor="hero-locality-select"
                      className="block text-[11px] font-semibold uppercase tracking-wider text-[#687385] dark:text-[#A9B4C6] leading-none mb-1 whitespace-nowrap"
                    >
                      Area in {CITY_CONFIG.name}
                    </label>
                    <select
                      id="hero-locality-select"
                      value={selectedLocality}
                      onChange={(e) => setSelectedLocality(e.target.value)}
                      className="w-full bg-transparent text-base md:text-sm font-semibold text-[#202938] dark:text-white focus:outline-none cursor-pointer pr-1"
                    >
                      <option value={`All ${CITY_CONFIG.name}`}>
                        All {CITY_CONFIG.name}
                      </option>
                      {CITY_CONFIG.areas.map((loc) => (
                        <option key={loc.slug} value={loc.name}>
                          {loc.name} ({loc.zone})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Part 3: Date */}
                <div className="w-full xl:w-[132px] shrink-0 min-h-[54px] flex items-center gap-2 px-3 py-2 rounded-xl bg-[#F8F6F1] dark:bg-[#0D1522] border border-[#E6E8EB] dark:border-[#233B5D]">
                  <Calendar className="w-4 h-4 text-[#233B5D] dark:text-[#82978A] shrink-0" />
                  <div className="text-left w-full min-w-0">
                    <label
                      htmlFor="hero-date-select"
                      className="block text-[11px] font-semibold uppercase tracking-wider text-[#687385] dark:text-[#A9B4C6] leading-none mb-1 whitespace-nowrap"
                    >
                      When?
                    </label>
                    <select
                      id="hero-date-select"
                      value={selectedDate}
                      onChange={(e) => setSelectedDate(e.target.value as 'today' | 'tomorrow' | 'custom')}
                      className="w-full bg-transparent text-base md:text-sm font-semibold text-[#202938] dark:text-white focus:outline-none cursor-pointer"
                    >
                      <option value="today">Today</option>
                      <option value="tomorrow">Tomorrow</option>
                      <option value="custom">This Weekend</option>
                    </select>
                  </div>
                </div>

                {/* Primary Amber Booking Search CTA */}
                <Button
                  type="submit"
                  variant="amber"
                  size="lg"
                  className="rounded-xl shrink-0 px-5 min-h-[52px] xl:min-h-[54px] w-full xl:w-auto touch-manipulation"
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                >
                  Find Pros
                </Button>
              </form>

              {/* Verifiable Real-Data Strip (from existing APIs + CITY_CONFIG only) */}
              <div className="grid grid-cols-3 gap-3 sm:gap-4 pt-2 max-w-xl">
                <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#233B5D]">
                  <div className="font-heading font-extrabold text-xl sm:text-2xl text-[#17243A] dark:text-white">
                    {isLoadingProviders ? (
                      <span className="inline-block h-6 w-10 rounded bg-[#EFECE3] dark:bg-[#233B5D] animate-pulse" />
                    ) : verifiedProvidersTotal !== null ? (
                      verifiedProvidersTotal
                    ) : (
                      '—'
                    )}
                  </div>
                  <div className="text-xs text-[#566173] dark:text-[#A9B4C6] mt-0.5">
                    Verified providers
                  </div>
                </div>

                <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#233B5D]">
                  <div className="font-heading font-extrabold text-xl sm:text-2xl text-[#17243A] dark:text-white">
                    {isLoadingCategories ? (
                      <span className="inline-block h-6 w-10 rounded bg-[#EFECE3] dark:bg-[#233B5D] animate-pulse" />
                    ) : !categoriesError ? (
                      categories.length
                    ) : (
                      '—'
                    )}
                  </div>
                  <div className="text-xs text-[#566173] dark:text-[#A9B4C6] mt-0.5">
                    Service categories
                  </div>
                </div>

                <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#233B5D]">
                  <div className="font-heading font-extrabold text-xl sm:text-2xl text-[#17243A] dark:text-white">
                    {CITY_CONFIG.areas.length}
                  </div>
                  <div className="text-xs text-[#566173] dark:text-[#A9B4C6] mt-0.5">
                    {CITY_CONFIG.name} localities
                  </div>
                </div>
              </div>
            </div>

            {/* Right Editorial Photography Composition */}
            <div className="lg:col-span-5">
              <div className="grid grid-cols-2 gap-4 items-stretch">
                <div className="relative h-64 sm:h-80 rounded-2xl overflow-hidden border border-[#E6E8EB] dark:border-[#233B5D] bg-[#17243A] shadow-elevation-2">
                  <Image
                    src="/categories/electricians.jpg"
                    alt={`Electrical maintenance service in ${CITY_CONFIG.name}`}
                    fill
                    priority
                    sizes="(max-width: 1024px) 45vw, 260px"
                    className="object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-[#17243A]/90 via-[#17243A]/45 to-transparent text-white">
                    <span className="text-xs font-semibold block">Electrical & Wiring</span>
                  </div>
                </div>

                <div className="flex flex-col gap-4">
                  <div className="relative h-44 sm:h-52 rounded-2xl overflow-hidden border border-[#E6E8EB] dark:border-[#233B5D] bg-[#17243A] shadow-elevation-2">
                    <Image
                      src="/categories/plumbers.jpg"
                      alt={`Plumbing and fixture service in ${CITY_CONFIG.name}`}
                      fill
                      priority
                      sizes="(max-width: 1024px) 45vw, 260px"
                      className="object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-[#17243A]/90 via-[#17243A]/45 to-transparent text-white">
                      <span className="text-xs font-semibold block">Plumbing & Fittings</span>
                    </div>
                  </div>

                  <div className="flex-1 rounded-2xl bg-[#17243A] text-white p-4 border border-[#233B5D] flex flex-col justify-between shadow-elevation-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#E9A23B]">
                      <Clock className="w-4 h-4 shrink-0" />
                      <span>Exclusive IST Slots</span>
                    </div>
                    <p className="text-xs text-[#CBD5E1] leading-relaxed mt-2">
                      Upfront pricing in {CITY_CONFIG.currencySymbol} INR with 10-minute checkout holds so your slot stays yours.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ======================================================== */}
        {/* SECTION 2: POPULAR SERVICE CATEGORIES (REAL DB API)      */}
        {/* ======================================================== */}
        <section className="py-14 sm:py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 border-t border-[#E6E8EB] dark:border-[#233B5D]">
          <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4 mb-10">
            <div>
              <Badge variant="sage" size="sm" className="mb-2.5">
                Service Directory
              </Badge>
              <h2 className="text-3xl sm:text-4xl font-heading font-extrabold tracking-tight text-[#17243A] dark:text-white">
                Services tailored to everyday home needs
              </h2>
              <p className="text-sm sm:text-base text-[#566173] dark:text-[#A9B4C6] mt-1.5">
                Live categories published in BookWise across {CITY_CONFIG.name}.
              </p>
            </div>
            <Link href="/providers" className="shrink-0">
              <Button variant="outline" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
                View All Services
              </Button>
            </Link>
          </div>

          {isLoadingCategories ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[0, 1, 2, 3, 4, 5].map((idx) => (
                <div
                  key={idx}
                  className="h-[340px] rounded-2xl bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#233B5D] animate-pulse"
                />
              ))}
            </div>
          ) : categoriesError ? (
            <div className="bg-white dark:bg-[#141F30] border border-[#E9A23B]/40 rounded-2xl p-8 text-center">
              <AlertCircle className="w-8 h-8 text-[#E9A23B] mx-auto mb-3" />
              <p className="text-sm font-semibold text-[#17243A] dark:text-white mb-1">
                Unable to load service categories
              </p>
              <p className="text-xs text-[#566173] dark:text-[#A9B4C6] mb-4">{categoriesError}</p>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                onClick={() => setReloadNonce((n) => n + 1)}
              >
                Retry
              </Button>
            </div>
          ) : categories.length === 0 ? (
            <div className="bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#233B5D] rounded-2xl p-8 text-center">
              <p className="text-sm font-semibold text-[#17243A] dark:text-white mb-1">
                No service categories published yet
              </p>
              <p className="text-xs text-[#566173] dark:text-[#A9B4C6] mb-4">
                Check back shortly or browse the provider directory directly.
              </p>
              <Link href="/providers">
                <Button variant="outline" size="sm">Open Provider Directory</Button>
              </Link>
            </div>
          ) : (
            <div className="flex overflow-x-auto pb-4 snap-x snap-mandatory sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:overflow-visible gap-5 sm:gap-6 scrollbar-none -mx-4 px-4 sm:mx-0 sm:px-0">
              {categories.slice(0, 6).map((cat, idx) => (
                <div
                  key={cat.id}
                  className="w-[84vw] max-w-[340px] sm:max-w-none sm:w-auto shrink-0 snap-center h-full"
                >
                  <HomeCategoryCard
                    id={cat.id}
                    slug={cat.slug}
                    name={cat.name}
                    description={cat.description}
                    isPopular={cat.isPopular}
                    priority={idx < 3}
                  />
                </div>
              ))}
            </div>
          )}
        </section>

        {/* ======================================================== */}
        {/* SECTION 3: FEATURED VERIFIED PROVIDERS                   */}
        {/* ======================================================== */}
        <section className="py-14 sm:py-20 bg-white dark:bg-[#141F30]/60 border-y border-[#E6E8EB] dark:border-[#233B5D]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4 mb-10">
              <div>
                <Badge variant="brand" size="sm" className="mb-2.5">
                  Verified Local Talent
                </Badge>
                <h2 className="text-3xl sm:text-4xl font-heading font-extrabold tracking-tight text-[#17243A] dark:text-white">
                  Meet Top Providers in Mumbai
                </h2>
                <p className="text-sm sm:text-base text-[#566173] dark:text-[#A9B4C6] mt-1.5">
                  Admin-reviewed professionals with live availability slots.
                </p>
              </div>
              <Link href="/providers" className="shrink-0">
                <Button variant="ghost" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
                  View All Providers
                </Button>
              </Link>
            </div>

            {isLoadingProviders ? (
              <div className="flex overflow-x-auto pb-4 snap-x snap-mandatory sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:overflow-visible gap-4 sm:gap-6 scrollbar-none -mx-4 px-4 sm:mx-0 sm:px-0">
                {[0, 1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className="w-[78vw] max-w-[310px] sm:w-auto sm:max-w-none shrink-0 snap-start h-[340px] rounded-2xl bg-[#F8F6F1] dark:bg-[#0D1522] animate-pulse border border-[#E6E8EB] dark:border-[#233B5D]"
                  />
                ))}
              </div>
            ) : providersError ? (
              <div className="bg-[#F8F6F1] dark:bg-[#0D1522] border border-[#E9A23B]/40 rounded-2xl p-8 text-center">
                <AlertCircle className="w-8 h-8 text-[#E9A23B] mx-auto mb-3" />
                <p className="text-sm font-semibold text-[#17243A] dark:text-white mb-1">
                  Provider directory temporarily unavailable
                </p>
                <p className="text-xs text-[#566173] dark:text-[#A9B4C6] mb-4">{providersError}</p>
                <Link href="/providers">
                  <Button variant="outline" size="sm">Open Provider Directory</Button>
                </Link>
              </div>
            ) : featuredProviders.filter((p) => p.isVerified).length === 0 ? (
              <div className="bg-[#F8F6F1] dark:bg-[#0D1522] border border-[#E6E8EB] dark:border-[#233B5D] rounded-2xl p-8 text-center">
                <ShieldCheck className="w-8 h-8 text-[#233B5D] dark:text-[#E9A23B] mx-auto mb-3" />
                <p className="text-sm font-semibold text-[#17243A] dark:text-white mb-1">
                  No verified providers listed yet
                </p>
                <p className="text-xs text-[#566173] dark:text-[#A9B4C6] mb-4">
                  Explore our service categories or check back soon as new professionals are verified.
                </p>
                <Link href="/providers">
                  <Button variant="outline" size="sm">Explore Directory</Button>
                </Link>
              </div>
            ) : (
              <div
                aria-label="Verified top providers in Mumbai"
                className="flex overflow-x-auto pb-4 snap-x snap-mandatory sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:overflow-visible gap-4 sm:gap-6 scrollbar-none -mx-4 px-4 sm:mx-0 sm:px-0"
              >
                {featuredProviders
                  .filter((prov) => prov.isVerified)
                  .map((prov, idx) => (
                    <div
                      key={prov.id}
                      className="w-[78vw] max-w-[310px] sm:w-auto sm:max-w-none shrink-0 snap-start h-full"
                    >
                      <HomeProviderCard
                        id={prov.id}
                        businessName={prov.businessName}
                        categoryName={prov.category?.name || 'Local Service'}
                        locality={
                          prov.address
                            ? prov.address.split(',')[0]
                            : prov.city || CITY_CONFIG.name
                        }
                        hourlyRate={prov.hourlyRate}
                        ratingAverage={prov.ratingAverage || 0}
                        ratingCount={prov.ratingCount || 0}
                        avatarUrl={prov.avatarUrl || null}
                        isVerified={prov.isVerified}
                        priority={idx < 4}
                      />
                    </div>
                  ))}
              </div>
            )}
          </div>
        </section>

        {/* ======================================================== */}
        {/* SECTION 4: HOW BOOKWISE WORKS                            */}
        {/* ======================================================== */}
        <section className="py-14 sm:py-20 bg-[#F8F6F1] dark:bg-[#0D1522]">
          <HowItWorksSteps />
        </section>

        {/* ======================================================== */}
        {/* SECTION 5: WHY CUSTOMERS TRUST BOOKWISE (NAVY BAND)      */}
        {/* ======================================================== */}
        <section className="py-14 sm:py-20 bg-[#17243A] text-white border-y border-[#233B5D]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              <div className="lg:col-span-5 space-y-4">
                <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#233B5D] border border-white/10 text-xs font-semibold text-[#E9A23B]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Built for Reliability</span>
                </span>
                <h2 className="text-3xl sm:text-4xl font-heading font-extrabold tracking-tight text-white">
                  Why households across {CITY_CONFIG.name} trust BookWise
                </h2>
                <p className="text-sm sm:text-base text-[#CBD5E1] leading-relaxed">
                  Every step—from choosing a service to confirming your appointment—is designed around clear expectations and dependable scheduling.
                </p>
              </div>

              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-5 sm:p-6 rounded-2xl bg-[#233B5D]/60 border border-white/10 space-y-2">
                  <ShieldCheck className="w-5 h-5 text-[#E9A23B]" />
                  <h3 className="font-heading font-bold text-base text-white">
                    Admin-Reviewed Listings
                  </h3>
                  <p className="text-sm text-[#CBD5E1] leading-relaxed">
                    New service providers undergo manual admin approval before appearing in public search results.
                  </p>
                </div>

                <div className="p-5 sm:p-6 rounded-2xl bg-[#233B5D]/60 border border-white/10 space-y-2">
                  <Lock className="w-5 h-5 text-[#E9A23B]" />
                  <h3 className="font-heading font-bold text-base text-white">
                    No Double Bookings
                  </h3>
                  <p className="text-sm text-[#CBD5E1] leading-relaxed">
                    Your selected appointment window is reserved during checkout so overlapping bookings cannot claim the same slot.
                  </p>
                </div>

                <div className="p-5 sm:p-6 rounded-2xl bg-[#233B5D]/60 border border-white/10 space-y-2">
                  <CheckCircle2 className="w-5 h-5 text-[#E9A23B]" />
                  <h3 className="font-heading font-bold text-base text-white">
                    Transparent Upfront Rates
                  </h3>
                  <p className="text-sm text-[#CBD5E1] leading-relaxed">
                    See fixed service charges and hourly rates in {CITY_CONFIG.currencySymbol} {CITY_CONFIG.currency} before confirming an appointment.
                  </p>
                </div>

                <div className="p-5 sm:p-6 rounded-2xl bg-[#233B5D]/60 border border-white/10 space-y-2">
                  <MessageSquare className="w-5 h-5 text-[#E9A23B]" />
                  <h3 className="font-heading font-bold text-base text-white">
                    Booking-Scoped Messaging
                  </h3>
                  <p className="text-sm text-[#CBD5E1] leading-relaxed">
                    Share building landmarks or timing updates directly with your booked provider without exposing personal details publicly.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ======================================================== */}
        {/* SECTION 6: REAL CUSTOMER REVIEWS (EXISTING API ONLY)     */}
        {/* ======================================================== */}
        <section className="py-14 sm:py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <Badge variant="sage" size="sm" className="mb-2.5">
              Verified Feedback
            </Badge>
            <h2 className="text-3xl sm:text-4xl font-heading font-extrabold tracking-tight text-[#17243A] dark:text-white">
              Feedback from completed bookings
            </h2>
            <p className="text-sm sm:text-base text-[#566173] dark:text-[#A9B4C6] mt-1.5">
              Reviews shown here come strictly from verified completed appointments.
            </p>
          </div>

          <TestimonialCarousel />
        </section>

        {/* ======================================================== */}
        {/* SECTION 7: FINAL BOOKING & PROVIDER CTA                  */}
        {/* ======================================================== */}
        <section className="pb-16 sm:pb-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
          <div className="rounded-2xl bg-[#233B5D] dark:bg-[#141F30] border border-[#233B5D] p-8 sm:p-12 lg:p-14 text-white flex flex-col lg:flex-row lg:items-center justify-between gap-8 shadow-elevation-3">
            <div className="max-w-2xl space-y-3">
              <span className="inline-block text-xs font-bold uppercase tracking-wider text-[#E9A23B]">
                BookWise {CITY_CONFIG.name}
              </span>
              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-heading font-extrabold tracking-tight text-white">
                Ready to book a specialist, or offer your services on BookWise?
              </h2>
              <p className="text-sm sm:text-base text-[#CBD5E1] leading-relaxed">
                Find local professionals with open time slots today, or set up a provider profile to manage services, hours, and customer bookings in one place.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
              <Link href="/providers" className="w-full sm:w-auto">
                <Button
                  variant="amber"
                  size="lg"
                  className="w-full sm:w-auto min-h-[48px]"
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                >
                  Book a Service
                </Button>
              </Link>
              <Link href="/auth/signup?role=PROVIDER" className="w-full sm:w-auto">
                <Button
                  variant="outline"
                  size="lg"
                  className="w-full sm:w-auto min-h-[48px] border-white/25 text-white hover:bg-white/10"
                >
                  Join as a Provider
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
