'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import gsap from 'gsap';
import {
  ShieldCheck,
  MapPin,
  Zap,
  Wrench,
  GraduationCap,
  Scissors,
  Utensils,
  ArrowRight,
  User,
  CheckCircle2,
  Calendar,
  Clock,
  Star,
  ChevronRight,
  Briefcase,
  Search,
  Lock,
  CreditCard,
  FileText,
  MessageSquare,
  Sparkles,
  AlertCircle,
} from 'lucide-react';
import { Navbar } from '@/components/layout/navbar';
import { Footer } from '@/components/layout/footer';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { CategoryCard } from '@/components/cards/category-card';
import { ProviderPhotoCard } from '@/components/cards/provider-photo-card';
import { AnimatedHeadline } from '@/components/animation/animated-headline';
import { Magnetic } from '@/components/animation/magnetic';
import { InfiniteMarquee } from '@/components/animation/infinite-marquee';
import { HowItWorksSteps } from '@/components/animation/how-it-works-steps';
import { TestimonialCarousel } from '@/components/cards/testimonial-carousel';
import { ApiClient } from '@/lib/api';
import { MUMBAI_AREAS } from '@bookwise/shared';

interface HomeProviderItem {
  id: string;
  businessName: string;
  avatarUrl?: string | null;
  category?: { name: string; slug: string } | null;
  address?: string;
  city?: string;
  hourlyRate: number;
  ratingAverage: number;
  ratingCount: number;
  bayesianRating: number;
  isVerified: boolean;
}

export default function HomePage() {
  const router = useRouter();

  // Search State: Service Query, Area in Mumbai, Date
  const [selectedCategory, setSelectedCategory] = React.useState('all');
  const [selectedLocality, setSelectedLocality] = React.useState('All Mumbai');
  const [selectedDate, setSelectedDate] = React.useState<'today' | 'tomorrow' | 'custom'>('today');
  const [searchQuery, setSearchQuery] = React.useState('');

  // Live Featured Verified Providers from Neon
  const [featuredProviders, setFeaturedProviders] = React.useState<HomeProviderItem[]>([]);
  const [isLoadingProviders, setIsLoadingProviders] = React.useState(true);
  const [providersError, setProvidersError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let isMounted = true;
    async function loadFeaturedProviders() {
      setIsLoadingProviders(true);
      setProvidersError(null);
      try {
        const res = await ApiClient.get<{ items: HomeProviderItem[] }>(
          '/providers?limit=4&sortBy=top_rated'
        );
        if (!isMounted) return;
        if (res.success && res.data?.items) {
          setFeaturedProviders(res.data.items);
        } else {
          setFeaturedProviders([]);
          setProvidersError(
            res.error?.code === 'DATABASE_UNAVAILABLE'
              ? 'Provider listings are temporarily unavailable. Please try again in a few moments.'
              : res.error?.message || 'Unable to load verified providers right now.'
          );
        }
      } catch {
        if (isMounted) {
          setFeaturedProviders([]);
          setProvidersError('Unable to reach the provider directory. Please check your connection.');
        }
      } finally {
        if (isMounted) setIsLoadingProviders(false);
      }
    }
    loadFeaturedProviders();
    return () => {
      isMounted = false;
    };
  }, []);

  // First-time Onboarding Hint State
  const [showOnboarding, setShowOnboarding] = React.useState(false);
  React.useEffect(() => {
    const dismissed = typeof window !== 'undefined' ? localStorage.getItem('bw_onboarding_dismissed') : null;
    if (!dismissed) setShowOnboarding(true);
  }, []);
  const dismissOnboarding = () => {
    setShowOnboarding(false);
    if (typeof window !== 'undefined') {
      localStorage.setItem('bw_onboarding_dismissed', 'true');
    }
  };

  // Stats Counter Refs for GSAP
  const countBookingsRef = React.useRef<HTMLSpanElement>(null);
  const countRatingRef = React.useRef<HTMLSpanElement>(null);
  const countArrivalRef = React.useRef<HTMLSpanElement>(null);
  const countLockRef = React.useRef<HTMLSpanElement>(null);

  // GSAP Counter Animation
  React.useEffect(() => {
    const ctx = gsap.context(() => {
      // Animate Bookings Counter
      const bookingsObj = { val: 0 };
      gsap.to(bookingsObj, {
        val: 15420,
        duration: 2.2,
        ease: 'power3.out',
        onUpdate: () => {
          if (countBookingsRef.current) {
            countBookingsRef.current.innerText = Math.floor(bookingsObj.val).toLocaleString('en-IN') + '+';
          }
        },
      });

      // Animate Rating Counter
      const ratingObj = { val: 0 };
      gsap.to(ratingObj, {
        val: 4.89,
        duration: 2.0,
        ease: 'power2.out',
        onUpdate: () => {
          if (countRatingRef.current) {
            countRatingRef.current.innerText = ratingObj.val.toFixed(2) + '★';
          }
        },
      });

      // Animate Arrival Counter
      const arrivalObj = { val: 90 };
      gsap.to(arrivalObj, {
        val: 38,
        duration: 2.0,
        ease: 'power3.out',
        onUpdate: () => {
          if (countArrivalRef.current) {
            countArrivalRef.current.innerText = '< ' + Math.floor(arrivalObj.val) + 'm';
          }
        },
      });

      // Animate Lock Counter
      const lockObj = { val: 0 };
      gsap.to(lockObj, {
        val: 100,
        duration: 1.8,
        ease: 'power2.out',
        onUpdate: () => {
          if (countLockRef.current) {
            countLockRef.current.innerText = Math.floor(lockObj.val) + '%';
          }
        },
      });
    });

    return () => ctx.revert();
  }, []);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (selectedCategory && selectedCategory !== 'all') {
      params.set('category', selectedCategory);
    }
    if (selectedLocality && selectedLocality !== 'All Mumbai') {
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

  // 6 Featured Service Categories (Photo Cards with WCAG Scrims)
  const categoryHighlights = [
    {
      slug: 'electricians',
      title: 'Master Electricians',
      desc: 'Wiring, MCBs, heavy appliance setup, inverter repairs, and coastal moisture protection.',
      icon: Zap,
      image: '/categories/electricians.jpg',
      colorTheme: 'amber' as const,
      badge: 'from ₹350/hr',
      ratingAverage: 4.88,
      providerCount: 140,
      availableArea: 'Andheri West',
      popular: ['Fan Fitting', 'Switchboard Repair', 'Inverter Wiring'],
      avatarSeeds: [
        { name: 'RS', bg: 'bg-amber-600' },
        { name: 'AK', bg: 'bg-orange-600' },
        { name: 'VB', bg: 'bg-yellow-600' },
      ],
    },
    {
      slug: 'plumbers',
      title: 'Skilled Plumbers',
      desc: 'High-rise pressure valves, geyser fittings, drain unclogging, and sanitary upgrades.',
      icon: Wrench,
      image: '/categories/plumbers.jpg',
      colorTheme: 'blue' as const,
      badge: 'from ₹300/hr',
      ratingAverage: 4.85,
      providerCount: 115,
      availableArea: 'Bandra West',
      popular: ['Tap Leakage', 'Geyser Installation', 'Drain Blockage'],
      avatarSeeds: [
        { name: 'MP', bg: 'bg-blue-600' },
        { name: 'SG', bg: 'bg-cyan-600' },
        { name: 'RK', bg: 'bg-indigo-600' },
      ],
    },
    {
      slug: 'home-tutors',
      title: 'CBSE & ICSE Tutors',
      desc: 'Experienced subject specialists for Class 6-12 Maths, Science, Physics, and Languages.',
      icon: GraduationCap,
      image: '/categories/home-tutors.jpg',
      colorTheme: 'emerald' as const,
      badge: 'from ₹500/hr',
      ratingAverage: 4.92,
      providerCount: 95,
      availableArea: 'Powai (IIT Area)',
      popular: ['Maths Class 10', 'Physics NEET', 'Chemistry CBSE'],
      avatarSeeds: [
        { name: 'SR', bg: 'bg-emerald-600' },
        { name: 'AN', bg: 'bg-teal-600' },
        { name: 'DK', bg: 'bg-green-600' },
      ],
    },
    {
      slug: 'tailors',
      title: 'Boutique Tailors',
      desc: 'Doorstep measurement, designer blouse stitching, suit alterations, and festive wear.',
      icon: Scissors,
      image: '/categories/tailors.jpg',
      colorTheme: 'purple' as const,
      badge: 'from ₹400/service',
      ratingAverage: 4.81,
      providerCount: 80,
      availableArea: 'Dadar & Worli',
      popular: ['Blouse Stitching', 'Pant Alteration', 'Kurti Custom'],
      avatarSeeds: [
        { name: 'KD', bg: 'bg-purple-600' },
        { name: 'PL', bg: 'bg-fuchsia-600' },
        { name: 'RV', bg: 'bg-violet-600' },
      ],
    },
    {
      slug: 'tiffin-services',
      title: 'Daily Homestyle Tiffin',
      desc: 'Nutritious, hygienic Maharashtrian, Gujarati, and Jain dabbas delivered hot to your doorstep.',
      icon: Utensils,
      image: '/categories/tiffin-services.jpg',
      colorTheme: 'rose' as const,
      badge: 'from ₹160/meal',
      ratingAverage: 4.89,
      providerCount: 160,
      availableArea: 'Lower Parel & Fort',
      popular: ['Mumbai Dabba', 'Gujarati Thali', 'Diet Meal Plan'],
      avatarSeeds: [
        { name: 'MD', bg: 'bg-rose-600' },
        { name: 'AS', bg: 'bg-pink-600' },
        { name: 'BT', bg: 'bg-red-600' },
      ],
    },
    {
      slug: 'appliance-repair',
      title: 'Appliance & AC Repair',
      desc: 'Anti-rust coastal AC servicing, jet wash, refrigerator compressor fixes, and washing machines.',
      icon: Sparkles,
      image: '/categories/appliance-repair.jpg',
      colorTheme: 'cyan' as const,
      badge: 'from ₹450/visit',
      ratingAverage: 4.86,
      providerCount: 110,
      availableArea: 'Juhu & Malad',
      popular: ['Split AC Deep Clean', 'Washing Machine Error', 'Fridge Cooling'],
      avatarSeeds: [
        { name: 'TK', bg: 'bg-cyan-600' },
        { name: 'NM', bg: 'bg-sky-600' },
        { name: 'SJ', bg: 'bg-blue-600' },
      ],
    },
  ];

  return (
    <div className="min-h-screen flex flex-col justify-between bg-slate-50 dark:bg-[#0B0F17] selection:bg-brand-500 selection:text-white transition-colors overflow-x-clip">
      <Navbar currentLocality={selectedLocality} onSelectLocality={setSelectedLocality} />

      {/* Dismissible First-Time User Onboarding Hint */}
      <AnimatePresence>
        {showOnboarding && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="bg-brand-600 text-white text-xs py-2 px-4 border-b border-brand-700"
          >
            <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>
                  <strong>Welcome to Bookwise Mumbai!</strong> Select your locality above or search for services below. All prices upfront with reserved time slots.
                </span>
              </div>
              <button
                type="button"
                onClick={dismissOnboarding}
                className="text-white/80 hover:text-white font-bold underline shrink-0 text-[11px]"
              >
                Got it, dismiss
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <main className="flex-1 w-full overflow-x-clip">
        {/* ======================================================== */}
        {/* SECTION 1: HERO (ELEVATED WITH AURORA MESH & 3-PART BAR) */}
        {/* ======================================================== */}
        <section className="relative pt-12 pb-20 md:pt-20 md:pb-28 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto text-center overflow-visible">
          {/* Animated Aurora Gradient Mesh Background */}
          <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] sm:w-[900px] h-[450px] bg-gradient-to-tr from-brand-600/15 via-indigo-500/10 to-accent-500/15 blur-[130px] rounded-full pointer-events-none -z-10" />

          {/* Trust Pill Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-brand-50/90 dark:bg-brand-950/60 border border-brand-200 dark:border-brand-800/80 text-brand-700 dark:text-brand-300 text-xs sm:text-sm font-bold mb-6 shadow-sm shadow-brand-500/5 backdrop-blur-md">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping shrink-0" />
            <ShieldCheck className="w-4 h-4 text-brand-600 dark:text-brand-400" />
            <span>Mumbai&apos;s Verified Local Services Platform</span>
          </div>

          {/* Hero Headline with Live Letter-by-Letter Reveal */}
          <AnimatedHeadline className="text-3xl sm:text-5xl lg:text-7xl font-extrabold tracking-tight text-slate-900 dark:text-white max-w-4xl mx-auto leading-[1.12]" />

          {/* Subtitle */}
          <p className="mt-4 sm:mt-5 text-sm sm:text-lg lg:text-xl text-slate-600 dark:text-slate-300 max-w-2xl mx-auto leading-relaxed">
            From master electricians & skilled plumbers to CBSE tutors, custom tailors,
            and daily tiffin dabbas. Reserved appointment slots, real customer ratings, and transparent upfront prices.
          </p>

          {/* Prominent 3-Part Search Bar ("Service" + "Area in Mumbai" + "Date") */}
          <div className="mt-7 sm:mt-9 max-w-4xl mx-auto">
            <form
              onSubmit={handleHeroSearch}
              className="bg-white dark:bg-slate-900/95 border border-slate-200 dark:border-slate-800 p-2 sm:p-3 rounded-2xl sm:rounded-3xl shadow-elevation-2 backdrop-blur-xl flex flex-col md:flex-row items-stretch gap-2 sm:gap-2.5"
            >
              {/* Part 1: What service do you need? */}
              <div className="w-full md:w-[38%] min-h-[50px] sm:min-h-0 flex items-center gap-2.5 px-3.5 py-2 sm:py-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200/80 dark:border-slate-800">
                <Search className="w-4 h-4 text-brand-500 shrink-0" />
                <div className="text-left w-full">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 leading-none mb-1">
                    What service?
                  </label>
                  <input
                    type="text"
                    placeholder="Electrician, Plumber, Tutor..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-transparent text-base md:text-sm font-semibold text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none"
                  />
                </div>
              </div>

              {/* Part 2: Area in Mumbai */}
              <div className="w-full md:w-[32%] min-h-[50px] sm:min-h-0 flex items-center gap-2.5 px-3.5 py-2 sm:py-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200/80 dark:border-slate-800">
                <MapPin className="w-4 h-4 text-accent-500 shrink-0" />
                <div className="text-left w-full">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 leading-none mb-1">
                    Area in Mumbai
                  </label>
                  <select
                    value={selectedLocality}
                    onChange={(e) => setSelectedLocality(e.target.value)}
                    className="w-full bg-transparent text-base md:text-sm font-semibold text-slate-900 dark:text-slate-100 focus:outline-none cursor-pointer"
                  >
                    <option value="All Mumbai">All Mumbai (Citywide)</option>
                    {MUMBAI_AREAS.map((loc) => (
                      <option key={loc.name} value={loc.name}>
                        {loc.name} ({loc.zone})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Part 3: When / Date */}
              <div className="w-full md:w-[20%] min-h-[50px] sm:min-h-0 flex items-center gap-2.5 px-3.5 py-2 sm:py-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200/80 dark:border-slate-800">
                <Calendar className="w-4 h-4 text-brand-500 shrink-0" />
                <div className="text-left w-full">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 leading-none mb-1">
                    When?
                  </label>
                  <select
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value as any)}
                    className="w-full bg-transparent text-base md:text-sm font-semibold text-slate-900 dark:text-slate-100 focus:outline-none cursor-pointer"
                  >
                    <option value="today">Today</option>
                    <option value="tomorrow">Tomorrow</option>
                    <option value="custom">This Weekend</option>
                  </select>
                </div>
              </div>

              {/* Primary Search CTA with Magnetic Hover */}
              <div className="w-full md:w-auto shrink-0">
                <Magnetic strength={8} className="w-full md:w-auto">
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    className="rounded-xl sm:rounded-2xl shrink-0 px-6 py-3.5 md:py-auto font-bold text-sm md:text-sm shadow-md shadow-brand-500/20 w-full md:w-auto min-h-[48px] md:min-h-0 touch-manipulation"
                    rightIcon={<ArrowRight className="w-4 h-4" />}
                  >
                    Find Pros
                  </Button>
                </Magnetic>
              </div>
            </form>
          </div>

          {/* GSAP Metric Counter Strip */}
          <div className="mt-8 max-w-4xl mx-auto grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 text-left">
            <div className="p-3.5 sm:p-4 rounded-2xl sm:rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 shadow-sm">
              <div className="flex items-center gap-2 text-brand-600 mb-1">
                <CheckCircle2 className="w-4 h-4" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Fulfilled
                </span>
              </div>
              <span
                ref={countBookingsRef}
                className="text-xl min-[380px]:text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white"
              >
                15,400+
              </span>
              <p className="text-[11px] text-slate-500 mt-0.5">Verified local bookings</p>
            </div>

            <div className="p-3.5 sm:p-4 rounded-2xl sm:rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 shadow-sm">
              <div className="flex items-center gap-2 text-amber-500 mb-1">
                <Star className="w-4 h-4 fill-amber-500" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Trust
                </span>
              </div>
              <span
                ref={countRatingRef}
                className="text-xl min-[380px]:text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white"
              >
                4.89★
              </span>
              <p className="text-[11px] text-slate-500 mt-0.5">Rated by real customers</p>
            </div>

            <div className="p-3.5 sm:p-4 rounded-2xl sm:rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 shadow-sm">
              <div className="flex items-center gap-2 text-blue-500 mb-1">
                <Clock className="w-4 h-4" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Speed
                </span>
              </div>
              <span
                ref={countArrivalRef}
                className="text-xl min-[380px]:text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white"
              >
                &lt; 38m
              </span>
              <p className="text-[11px] text-slate-500 mt-0.5">Avg. Mumbai arrival</p>
            </div>

            <div className="p-3.5 sm:p-4 rounded-2xl sm:rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 shadow-sm">
              <div className="flex items-center gap-2 text-emerald-500 mb-1">
                <ShieldCheck className="w-4 h-4" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Conflict-Free
                </span>
              </div>
              <span
                ref={countLockRef}
                className="text-xl min-[380px]:text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white"
              >
                100%
              </span>
              <p className="text-[11px] text-slate-500 mt-0.5">Exclusive slot reservations</p>
            </div>
          </div>
        </section>

        {/* ======================================================== */}
        {/* INFINITE MARQUEE TICKER (MUMBAI AREAS & SERVICES)        */}
        {/* ======================================================== */}
        <InfiniteMarquee />

        {/* ======================================================== */}
        {/* SECTION 2: CATEGORY PHOTO CARDS                          */}
        {/* ======================================================== */}
        <section className="py-16 sm:py-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4 mb-10">
            <div>
              <Badge variant="brand" size="sm" className="mb-2">
                Verified Categories
              </Badge>
              <h2 className="text-3xl sm:text-4xl font-heading font-extrabold text-slate-900 dark:text-white">
                Expertise for every corner of your home & life
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                Admin-reviewed local categories, real customer ratings, and transparent upfront hourly rates.
              </p>
            </div>
            <Link href="/providers">
              <Button variant="outline" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
                View all categories
              </Button>
            </Link>
          </div>

          {/* Category Cards: Horizontal Swipe Carousel on Mobile, 3-Col Grid on Desktop */}
          <div className="flex overflow-x-auto pb-4 snap-x snap-mandatory sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:overflow-visible gap-5 scrollbar-none -mx-4 px-4 sm:mx-0 sm:px-0">
            {categoryHighlights.map((cat, idx) => (
              <div key={cat.slug} className="w-[85vw] max-w-[340px] sm:max-w-none sm:w-auto shrink-0 snap-center h-full">
                <CategoryCard
                  slug={cat.slug}
                  title={cat.title}
                  desc={cat.desc}
                  icon={cat.icon}
                  image={cat.image}
                  badge={cat.badge}
                  popular={cat.popular}
                  colorTheme={cat.colorTheme}
                  ratingAverage={cat.ratingAverage}
                  providerCount={cat.providerCount}
                  availableArea={cat.availableArea}
                  avatarSeeds={cat.avatarSeeds}
                  priority={idx < 3}
                />
              </div>
            ))}
          </div>
        </section>

        {/* ======================================================== */}
        {/* SECTION 3: HOW IT WORKS (SVG PATH PROGRESS DRAWING)      */}
        {/* ======================================================== */}
        <section className="py-16 sm:py-24 bg-white dark:bg-slate-900/60 border-y border-slate-200/80 dark:border-slate-800/80">
          <HowItWorksSteps />
        </section>

        {/* ======================================================== */}
        {/* SECTION 4: TOP RATED NEAR YOU (PROVIDER PHOTO CARDS)     */}
        {/* ======================================================== */}
        <section className="py-16 sm:py-24 bg-slate-100/50 dark:bg-slate-900/30">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4 mb-10">
              <div>
                <Badge variant="brand" size="sm" className="mb-2">
                  Verified Local Talent
                </Badge>
                <h2 className="text-3xl sm:text-4xl font-heading font-extrabold text-slate-900 dark:text-white">
                  Meet Top Providers in Mumbai
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Ready to book with reserved appointment slots.
                </p>
              </div>
              <Link href="/providers">
                <Button variant="ghost" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
                  View All Providers
                </Button>
              </Link>
            </div>

            {isLoadingProviders ? (
              <div className="flex overflow-x-auto pb-4 snap-x snap-mandatory sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:overflow-visible gap-4 scrollbar-none -mx-4 px-4 sm:mx-0 sm:px-0">
                {[0, 1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className="w-[78vw] max-w-[310px] sm:w-auto sm:max-w-none shrink-0 snap-start h-[390px] sm:h-[410px] rounded-3xl bg-slate-200/70 dark:bg-slate-800/70 animate-pulse border border-slate-200 dark:border-slate-800"
                  />
                ))}
              </div>
            ) : providersError ? (
              <div className="bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900/50 rounded-2xl p-8 text-center">
                <AlertCircle className="w-8 h-8 text-amber-500 mx-auto mb-3" />
                <p className="text-sm font-semibold text-slate-900 dark:text-white mb-1">
                  Provider directory temporarily unavailable
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">{providersError}</p>
                <Link href="/providers">
                  <Button variant="outline" size="sm">Open Provider Directory</Button>
                </Link>
              </div>
            ) : featuredProviders.filter((p) => p.isVerified).length === 0 ? (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center">
                <ShieldCheck className="w-8 h-8 text-brand-500 mx-auto mb-3" />
                <p className="text-sm font-semibold text-slate-900 dark:text-white mb-1">
                  No verified providers listed yet
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                  Explore our service categories or check back soon as new Mumbai professionals are verified.
                </p>
                <Link href="/providers">
                  <Button variant="outline" size="sm">Explore Directory</Button>
                </Link>
              </div>
            ) : (
              <div
                aria-label="Verified top providers in Mumbai"
                className="flex overflow-x-auto pb-4 snap-x snap-mandatory sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:overflow-visible gap-4 scrollbar-none -mx-4 px-4 sm:mx-0 sm:px-0"
              >
                {featuredProviders
                  .filter((prov) => prov.isVerified)
                  .map((prov) => (
                    <div
                      key={prov.id}
                      className="w-[78vw] max-w-[310px] sm:w-auto sm:max-w-none shrink-0 snap-start h-full"
                    >
                      <ProviderPhotoCard
                        id={prov.id}
                        businessName={prov.businessName}
                        name={prov.businessName}
                        categoryName={prov.category?.name || 'Local Service'}
                        locality={prov.address ? prov.address.split(',')[0] : prov.city || 'Mumbai'}
                        hourlyRate={prov.hourlyRate}
                        ratingAverage={prov.ratingAverage || 0}
                        ratingCount={prov.ratingCount || 0}
                        bayesianRating={prov.bayesianRating || 0}
                        image={prov.avatarUrl || null}
                        isVerified={prov.isVerified}
                      />
                    </div>
                  ))}
              </div>
            )}
          </div>
        </section>

        {/* ======================================================== */}
        {/* SECTION 6: REAL MUMBAI CUSTOMER STORIES (3D CAROUSEL)    */}
        {/* ======================================================== */}
        <section className="py-16 sm:py-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <Badge variant="brand" size="sm" className="mb-2">
              Verified Feedback
            </Badge>
            <h2 className="text-3xl sm:text-4xl font-heading font-extrabold text-slate-900 dark:text-white">
              Loved by households across Mumbai
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              Real reviews tied to completed bookings with verified customer protection.
            </p>
          </div>

          <TestimonialCarousel />
        </section>

        {/* ======================================================== */}
        {/* SECTION 7: BECOME A PROVIDER BANNER                      */}
        {/* ======================================================== */}
        <section className="py-16 sm:py-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl bg-gradient-to-tr from-brand-900 via-indigo-900 to-slate-900 p-8 sm:p-14 text-white shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-96 h-96 bg-brand-500/20 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
            <div className="relative z-10 max-w-2xl">
              <Badge variant="warning" size="sm" className="mb-4">
                Partner with Bookwise
              </Badge>
              <h2 className="text-3xl sm:text-4xl font-heading font-extrabold tracking-tight">
                Are you an experienced electrician, tutor, or artisan in Mumbai?
              </h2>
              <p className="mt-4 text-xs sm:text-sm text-brand-100 leading-relaxed">
                Join verified local professionals in Mumbai. Stop losing bookings to chaotic phone calls.
                Receive confirmed slot bookings, manage your schedule online, and collect verified customer reviews.
              </p>
              <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <Magnetic strength={10} className="w-full sm:w-auto">
                  <Link href="/auth/signup" className="w-full sm:w-auto block">
                    <Button
                      variant="primary"
                      size="lg"
                      className="w-full sm:w-auto min-h-[48px] bg-accent-500 hover:bg-accent-600 text-slate-950 font-extrabold border-none touch-manipulation"
                      rightIcon={<ArrowRight className="w-4 h-4" />}
                    >
                      Join as a Provider
                    </Button>
                  </Link>
                </Magnetic>
                <Link href="/providers" className="w-full sm:w-auto block">
                  <Button
                    variant="outline"
                    size="lg"
                    className="w-full sm:w-auto min-h-[48px] border-white/30 text-white hover:bg-white/10 touch-manipulation"
                  >
                    Find Services Instead
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
