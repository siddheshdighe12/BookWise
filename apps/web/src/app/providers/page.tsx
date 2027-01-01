'use client';

import * as React from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  MapPin,
  Star,
  ShieldCheck,
  ChevronRight,
  Filter,
  Zap,
  Wrench,
  GraduationCap,
  Scissors,
  Utensils,
  Sparkles,
  ArrowRight,
  SlidersHorizontal,
  Map as MapIcon,
  Grid,
  LocateFixed,
  Navigation,
  Compass,
  Check,
  X,
  Clock,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { ProviderPhotoCard } from '@/components/cards/provider-photo-card';
import { ThemeToggle } from '@/components/theme-toggle';
import { NotificationBell } from '@/components/notifications/notification-bell';
import { Footer } from '@/components/layout/footer';
import { Navbar } from '@/components/layout/navbar';
import { MobileFilterDrawer, ProviderSortOption } from '@/components/search/mobile-filter-drawer';
import { ApiClient } from '@/lib/api';
import {
  CITY_CONFIG,
  MUMBAI_AREAS,
  DEFAULT_MUMBAI_CENTER,
  Locality,
} from '@bookwise/shared';

interface CategoryOption {
  id: string;
  name: string;
  slug: string;
}

interface ProviderServiceSummary {
  id: string;
  title: string;
  price: number;
  durationMinutes: number;
}

interface ProviderItem {
  id: string;
  businessName: string;
  name?: string;
  avatarUrl?: string | null;
  bio: string;
  hourlyRate: number;
  address: string;
  city?: string;
  postalCode?: string;
  latitude: number;
  longitude: number;
  ratingAverage: number;
  ratingCount: number;
  bayesianRating: number;
  isVerified: boolean;
  isFeatured?: boolean;
  category: {
    id: string;
    name: string;
    slug: string;
  };
  services?: ProviderServiceSummary[];
  distanceKm?: number;
}

const ALL_CITY_LOCALITY: Locality = {
  name: `All ${CITY_CONFIG.name}`,
  slug: `all-${CITY_CONFIG.name.toLowerCase().replace(/\s+/g, '-')}`,
  zone: 'Citywide',
  lat: CITY_CONFIG.center.lat,
  lng: CITY_CONFIG.center.lng,
  pin: CITY_CONFIG.areas[0]?.pin || '400001',
};

const POPULAR_CITY_LOCALITIES = [
  ALL_CITY_LOCALITY.name,
  ...CITY_CONFIG.areas.slice(0, 10).map((a) => a.name),
];

// Dynamically import ProviderMap with SSR disabled to prevent Leaflet window reference errors
const ProviderMap = dynamic(
  () => import('@/components/map/provider-map').then((mod) => mod.ProviderMap),
  {
    ssr: false,
    loading: () => (
      <div className="h-[550px] w-full rounded-2xl bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#233B5D] flex items-center justify-center">
        <div className="flex flex-col items-center gap-2 text-xs font-semibold text-[#566173] dark:text-[#A9B4C6]">
          <div className="w-8 h-8 border-3 border-[#17243A] dark:border-[#E9A23B] border-t-transparent rounded-full animate-spin" />
          <span>Loading Interactive Map...</span>
        </div>
      </div>
    ),
  }
);

function ProvidersListContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [viewMode, setViewMode] = React.useState<'split' | 'grid'>('split');
  const [mobileView, setMobileView] = React.useState<'list' | 'map'>('list');
  const [isMobileFilterOpen, setIsMobileFilterOpen] = React.useState<boolean>(false);
  const [categories, setCategories] = React.useState<CategoryOption[]>([]);
  const [selectedCategory, setSelectedCategory] = React.useState<string>('all');
  const [searchQuery, setSearchQuery] = React.useState<string>('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = React.useState<string>('');
  const [sortBy, setSortBy] = React.useState<ProviderSortOption>('best_match');
  const [radiusKm, setRadiusKm] = React.useState<number>(15);
  const [minRating, setMinRating] = React.useState<number>(0);
  const [maxPrice, setMaxPrice] = React.useState<number>(2000);
  const [page, setPage] = React.useState<number>(1);
  const [totalResults, setTotalResults] = React.useState<number>(0);
  const [totalPages, setTotalPages] = React.useState<number>(1);
  const [reloadNonce, setReloadNonce] = React.useState<number>(0);

  // Active filters count for mobile badge
  const activeFiltersCount = React.useMemo(() => {
    let count = 0;
    if (selectedCategory !== 'all') count++;
    if (sortBy !== 'best_match') count++;
    if (radiusKm !== 15) count++;
    if (minRating > 0) count++;
    if (maxPrice < 2000) count++;
    return count;
  }, [selectedCategory, sortBy, radiusKm, minRating, maxPrice]);

  const handleResetFilters = () => {
    setSelectedCategory('all');
    setSortBy('best_match');
    setRadiusKm(15);
    setMinRating(0);
    setMaxPrice(2000);
    setSearchQuery('');
    setDebouncedSearchQuery('');
    setCurrentLocality(ALL_CITY_LOCALITY);
    setUserCoords(CITY_CONFIG.center);
    setPage(1);
  };

  // User search origin location (Default citywide so all verified providers load)
  const [currentLocality, setCurrentLocality] = React.useState<Locality>(ALL_CITY_LOCALITY);
  const [userCoords, setUserCoords] = React.useState<{ lat: number; lng: number }>(CITY_CONFIG.center);

  // Debounce search query
  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Load real categories from backend API
  React.useEffect(() => {
    let isMounted = true;
    async function loadCategories() {
      try {
        const res = await ApiClient.get<CategoryOption[]>('/categories');
        if (isMounted && res.success && Array.isArray(res.data)) {
          setCategories(res.data);
        }
      } catch {
        // Keep categories empty if unreachable; providers search still works
      }
    }
    loadCategories();
    return () => {
      isMounted = false;
    };
  }, []);

  // Sync incoming search query parameters from Homepage / URL
  React.useEffect(() => {
    const cat = searchParams.get('category');
    if (cat) setSelectedCategory(cat);

    const locName = searchParams.get('locality');
    if (locName && !locName.startsWith('All ')) {
      const match = CITY_CONFIG.areas.find(
        (l) => l.name.toLowerCase() === locName.toLowerCase() || l.slug === locName.toLowerCase()
      );
      if (match) {
        setCurrentLocality(match);
        setUserCoords({ lat: match.lat, lng: match.lng });
      } else {
        setCurrentLocality({
          name: locName,
          slug: locName.toLowerCase().replace(/\s+/g, '-'),
          zone: CITY_CONFIG.name,
          lat: CITY_CONFIG.center.lat,
          lng: CITY_CONFIG.center.lng,
          pin: '',
        });
      }
    }

    const q = searchParams.get('q');
    if (q) {
      setSearchQuery(q);
      setDebouncedSearchQuery(q.trim());
    }

    const sortParam = searchParams.get('sort') as ProviderSortOption | null;
    if (
      sortParam &&
      ['nearest', 'best_match', 'top_rated', 'price_asc', 'price_desc', 'most_reviewed', 'recently_verified'].includes(sortParam)
    ) {
      setSortBy(sortParam);
    }

    const pageParam = Number(searchParams.get('page'));
    if (Number.isInteger(pageParam) && pageParam > 0) {
      setPage(pageParam);
    }
  }, [searchParams]);

  const [providers, setProviders] = React.useState<ProviderItem[]>([]);
  const [selectedProviderId, setSelectedProviderId] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState<boolean>(true);
  const [errorState, setErrorState] = React.useState<{ message: string; isDatabaseUnavailable: boolean } | null>(null);
  const [isDetectingLocation, setIsDetectingLocation] = React.useState<boolean>(false);
  const [locationNotice, setLocationNotice] = React.useState<string | null>(null);

  // Geolocation detection
  const handleDetectLocation = () => {
    setLocationNotice(null);
    if (!navigator.geolocation) {
      setLocationNotice('Geolocation is not supported by your browser. Please choose a Mumbai locality instead.');
      return;
    }
    setIsDetectingLocation(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserCoords(coords);
        setCurrentLocality({
          name: 'Current Device Location',
          slug: 'gps',
          zone: 'Nearby',
          lat: coords.lat,
          lng: coords.lng,
          pin: 'Nearby',
        });
        setPage(1);
        setIsDetectingLocation(false);
      },
      () => {
        setIsDetectingLocation(false);
        setLocationNotice('Location permission was denied or unavailable. You can still browse by Mumbai locality.');
      },
      { timeout: 8000 }
    );
  };

  // Search & Filter Providers (Real Neon Database Only)
  React.useEffect(() => {
    let isMounted = true;
    async function loadProviders() {
      setLoading(true);
      setErrorState(null);
      try {
        const queryParams = new URLSearchParams({
          sortBy,
          page: String(page),
          limit: '12',
        });

        if (currentLocality.slug === 'gps' || sortBy === 'nearest') {
          queryParams.set('lat', String(userCoords.lat));
          queryParams.set('lng', String(userCoords.lng));
          queryParams.set('radiusKm', String(radiusKm));
        } else if (!currentLocality.name.startsWith('All ')) {
          queryParams.set('locality', currentLocality.name.replace(/\s+(West|East)$/i, ''));
        }

        if (selectedCategory !== 'all') queryParams.set('categorySlug', selectedCategory);
        if (debouncedSearchQuery) queryParams.set('searchQuery', debouncedSearchQuery);
        if (minRating > 0) queryParams.set('minRating', String(minRating));
        if (maxPrice < 2000) queryParams.set('maxPrice', String(maxPrice));

        // Sync URL search parameters cleanly
        const urlParams = new URLSearchParams();
        if (selectedCategory !== 'all') urlParams.set('category', selectedCategory);
        if (!currentLocality.name.startsWith('All ')) urlParams.set('locality', currentLocality.name);
        if (debouncedSearchQuery) urlParams.set('q', debouncedSearchQuery);
        if (sortBy !== 'best_match') urlParams.set('sort', sortBy);
        if (page > 1) urlParams.set('page', String(page));
        const nextUrl = urlParams.toString() ? `/providers?${urlParams.toString()}` : '/providers';
        if (
          typeof window !== 'undefined' &&
          `${window.location.pathname}${window.location.search}` !== nextUrl
        ) {
          router.replace(nextUrl, { scroll: false });
        }

        const res = await ApiClient.get<{
          items: ProviderItem[];
          total: number;
          page: number;
          limit: number;
          totalPages: number;
        }>(`/providers?${queryParams.toString()}`);

        if (!isMounted) return;

        if (res.success && res.data) {
          const items = Array.isArray(res.data.items) ? res.data.items : [];
          setProviders(items);
          setTotalResults(res.data.total ?? items.length ?? 0);
          setTotalPages(Math.max(1, res.data.totalPages ?? 1));
        } else {
          setProviders([]);
          setTotalResults(0);
          setTotalPages(1);
          const isDbUnavailable = res.error?.code === 'DATABASE_UNAVAILABLE';
          setErrorState({
            isDatabaseUnavailable: isDbUnavailable,
            message: isDbUnavailable
              ? 'Service listings are temporarily unavailable. Please try again in a few moments.'
              : res.error?.message || 'Failed to load verified providers.',
          });
        }
      } catch {
        if (isMounted) {
          setProviders([]);
          setTotalResults(0);
          setTotalPages(1);
          setErrorState({
            isDatabaseUnavailable: true,
            message: 'Unable to reach the provider search service. Please check your connection and retry.',
          });
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadProviders();
    return () => {
      isMounted = false;
    };
  }, [
    userCoords,
    currentLocality,
    radiusKm,
    selectedCategory,
    debouncedSearchQuery,
    sortBy,
    minRating,
    maxPrice,
    page,
    reloadNonce,
    router,
  ]);

  const getCategoryIcon = (slug: string) => {
    switch (slug) {
      case 'electricians':
        return <Zap className="w-3.5 h-3.5 text-amber-500" />;
      case 'plumbers':
        return <Wrench className="w-3.5 h-3.5 text-blue-500" />;
      case 'home-tutors':
        return <GraduationCap className="w-3.5 h-3.5 text-emerald-500" />;
      case 'tailors':
        return <Scissors className="w-3.5 h-3.5 text-purple-500" />;
      case 'tiffin-services':
        return <Utensils className="w-3.5 h-3.5 text-rose-500" />;
      default:
        return <Sparkles className="w-3.5 h-3.5 text-brand-500" />;
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F6F1] dark:bg-[#0D1522] flex flex-col justify-between overflow-x-clip">
      {/* Top Navbar */}
      <Navbar
        currentLocality={currentLocality.name}
        onSelectLocality={(locName) => {
          if (locName.startsWith('All ')) {
            setCurrentLocality(ALL_CITY_LOCALITY);
            setUserCoords(CITY_CONFIG.center);
          } else {
            const match = CITY_CONFIG.areas.find((l) => l.name === locName);
            if (match) {
              setCurrentLocality(match);
              setUserCoords({ lat: match.lat, lng: match.lng });
            }
          }
        }}
      />

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex-1 w-full overflow-x-clip">
        {/* Editorial Directory Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
          <div>
            <Badge variant="sage" size="sm" className="mb-2">
              {CITY_CONFIG.name} Service Directory
            </Badge>
            <h1 className="font-heading font-extrabold text-2xl sm:text-4xl tracking-tight text-[#17243A] dark:text-white">
              Verified professionals in {currentLocality.name.startsWith('All ') ? CITY_CONFIG.name : currentLocality.name}
            </h1>
            <p className="text-sm text-[#566173] dark:text-[#A9B4C6] mt-1">
              Filter by trade, locality, radius, or hourly rate and pick an open IST slot directly.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#233B5D] text-xs font-semibold text-[#17243A] dark:text-white shrink-0 self-start sm:self-auto">
            <span className="w-2 h-2 rounded-full bg-[#25845A]" />
            <span>Admin-Reviewed Providers Only</span>
          </div>
        </div>

        {/* Search & Spatial Filters Bar */}
        <div className="bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#233B5D] rounded-2xl p-3.5 sm:p-5 shadow-elevation-1 mb-6 space-y-3 sm:space-y-4">
          <div className="flex flex-col lg:flex-row gap-2.5 sm:gap-3">
            {/* Search Input Row with Mobile Filters Trigger */}
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <div className="relative flex-1 min-w-0">
                <Search className="absolute left-3.5 top-3 w-4 h-4 text-[#687385]" />
                <input
                  type="text"
                  placeholder="Search specialty, plumber, electrician..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-[#E6E8EB] dark:border-[#233B5D] bg-[#F8F6F1] dark:bg-[#0D1522] text-base md:text-sm text-[#202938] dark:text-white placeholder-[#687385] focus:outline-none focus:ring-2 focus:ring-[#233B5D]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search query"
                    className="absolute right-2.5 top-2.5 w-6 h-6 rounded-full flex items-center justify-center text-[#687385] hover:text-[#17243A] dark:hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* GPS Locate Button */}
              <Button
                variant="outline"
                size="sm"
                onClick={handleDetectLocation}
                disabled={isDetectingLocation}
                className="rounded-xl shrink-0 min-h-[44px] md:min-h-0"
                leftIcon={<LocateFixed className={`w-3.5 h-3.5 text-[#17243A] dark:text-[#E9A23B] ${isDetectingLocation ? 'animate-spin' : ''}`} />}
              >
                <span className="hidden sm:inline">Nearby</span>
              </Button>

              {/* Mobile Filters Trigger Button with Active Count Badge */}
              <button
                type="button"
                onClick={() => setIsMobileFilterOpen(true)}
                className="lg:hidden relative min-h-[44px] px-3.5 py-2 rounded-xl border border-[#E6E8EB] dark:border-[#233B5D] bg-[#F8F6F1] dark:bg-[#0D1522] text-xs font-bold text-[#17243A] dark:text-white flex items-center gap-1.5 shrink-0 active:scale-95 transition-all"
              >
                <SlidersHorizontal className="w-4 h-4 text-[#17243A] dark:text-[#E9A23B]" />
                <span>Filters</span>
                {activeFiltersCount > 0 && (
                  <span className="w-5 h-5 rounded-full bg-[#E9A23B] text-[#17243A] text-[10px] font-extrabold flex items-center justify-center">
                    {activeFiltersCount}
                  </span>
                )}
              </button>
            </div>

            {/* Desktop Controls (Locality, Radius, Sort, View Mode Toggle) */}
            <div className="hidden lg:flex items-center gap-2.5 flex-wrap">
              {/* Locality Selector */}
              <select
                aria-label={`Filter by ${CITY_CONFIG.name} locality`}
                value={currentLocality.name}
                onChange={(e) => {
                  const val = e.target.value;
                  setPage(1);
                  if (val.startsWith('All ')) {
                    setCurrentLocality(ALL_CITY_LOCALITY);
                    setUserCoords(CITY_CONFIG.center);
                  } else {
                    const match = CITY_CONFIG.areas.find(
                      (l) => l.name.toLowerCase() === val.toLowerCase() || l.name.toLowerCase().startsWith(val.toLowerCase())
                    );
                    setCurrentLocality(
                      match || {
                        name: val,
                        slug: val.toLowerCase().replace(/\s+/g, '-'),
                        zone: CITY_CONFIG.name,
                        lat: CITY_CONFIG.center.lat,
                        lng: CITY_CONFIG.center.lng,
                        pin: '',
                      }
                    );
                    if (match) setUserCoords({ lat: match.lat, lng: match.lng });
                  }
                }}
                className="px-3 py-2.5 rounded-xl border border-[#E6E8EB] dark:border-[#233B5D] bg-[#F8F6F1] dark:bg-[#0D1522] text-xs font-bold text-[#202938] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#233B5D]"
              >
                {POPULAR_CITY_LOCALITIES.map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </select>

              {/* Radius Selector Pills */}
              <div className="flex items-center gap-1 bg-[#F8F6F1] dark:bg-[#0D1522] p-1 rounded-xl border border-[#E6E8EB] dark:border-[#233B5D]">
                <span className="text-[11px] font-bold text-[#687385] pl-2 pr-1">Radius:</span>
                {[5, 10, 15, 25].map((km) => (
                  <button
                    key={km}
                    type="button"
                    onClick={() => {
                      setRadiusKm(km);
                      setPage(1);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                      radiusKm === km
                        ? 'bg-[#17243A] dark:bg-[#E9A23B] text-white dark:text-[#17243A] shadow-xs'
                        : 'text-[#566173] dark:text-[#A9B4C6] hover:text-[#17243A] dark:hover:text-white'
                    }`}
                  >
                    {km}km
                  </button>
                ))}
              </div>

              {/* Sort Selector */}
              <div className="flex items-center gap-2">
                <select
                  aria-label="Sort providers"
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value as ProviderSortOption);
                    setPage(1);
                  }}
                  className="w-full sm:w-auto px-3.5 py-2.5 rounded-xl border border-[#E6E8EB] dark:border-[#233B5D] bg-[#F8F6F1] dark:bg-[#0D1522] text-xs font-bold text-[#202938] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#233B5D]"
                >
                  <option value="best_match">Best Match (Verified)</option>
                  <option value="top_rated">Highest Rated</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                  <option value="most_reviewed">Most Reviewed</option>
                  <option value="recently_verified">Recently Verified</option>
                  <option value="nearest">Distance (Nearest First)</option>
                </select>
              </div>

              {/* View Mode Toggle Button */}
              <div className="flex items-center p-1 rounded-xl bg-[#F8F6F1] dark:bg-[#0D1522] border border-[#E6E8EB] dark:border-[#233B5D] self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setViewMode('split')}
                  className={`p-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition-all ${
                    viewMode === 'split'
                      ? 'bg-[#17243A] dark:bg-[#E9A23B] text-white dark:text-[#17243A] shadow-xs'
                      : 'text-[#566173] hover:text-[#17243A] dark:text-[#A9B4C6] dark:hover:text-white'
                  }`}
                  title="Split Map + List View"
                >
                  <MapIcon className="w-4 h-4" />
                  <span className="hidden sm:inline">Map</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className={`p-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition-all ${
                    viewMode === 'grid'
                      ? 'bg-[#17243A] dark:bg-[#E9A23B] text-white dark:text-[#17243A] shadow-xs'
                      : 'text-[#566173] hover:text-[#17243A] dark:text-[#A9B4C6] dark:hover:text-white'
                  }`}
                  title="Full Grid View"
                >
                  <Grid className="w-4 h-4" />
                  <span className="hidden sm:inline">Grid</span>
                </button>
              </div>
            </div>
          </div>

          {/* Category Filter Pills (Loaded from Neon) */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('all');
                setPage(1);
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all ${
                selectedCategory === 'all'
                  ? 'bg-[#17243A] dark:bg-[#E9A23B] text-white dark:text-[#17243A] shadow-xs'
                  : 'bg-[#F8F6F1] dark:bg-[#0D1522] text-[#566173] dark:text-[#A9B4C6] border border-[#E6E8EB] dark:border-[#233B5D] hover:border-[#233B5D]'
              }`}
            >
              All Categories
            </button>

            {categories.map((cat) => {
              const isSelected = selectedCategory === cat.slug;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat.slug);
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0 flex items-center gap-1.5 transition-all ${
                    isSelected
                      ? 'bg-[#17243A] dark:bg-[#E9A23B] text-white dark:text-[#17243A] shadow-xs'
                      : 'bg-[#F8F6F1] dark:bg-[#0D1522] text-[#566173] dark:text-[#A9B4C6] border border-[#E6E8EB] dark:border-[#233B5D] hover:border-[#233B5D]'
                  }`}
                >
                  {getCategoryIcon(cat.slug)}
                  <span>{cat.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Geolocation Notice */}
        {locationNotice && (
          <div className="mb-4 p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/50 text-xs text-amber-800 dark:text-amber-200 flex items-center justify-between gap-3">
            <span>{locationNotice}</span>
            <button
              type="button"
              onClick={() => setLocationNotice(null)}
              aria-label="Dismiss location notice"
              className="text-amber-700 dark:text-amber-300 font-bold"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Results Metadata Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4 px-1 text-xs">
          <div className="text-slate-600 dark:text-slate-400">
            Showing <strong className="text-slate-900 dark:text-white">{providers.length}</strong>
            {totalResults > providers.length ? ` of ${totalResults}` : ''} verified providers in{' '}
            <strong className="text-slate-900 dark:text-white">{currentLocality.name}</strong>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-slate-500">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Live Verified Marketplace</span>
          </div>
        </div>

        {/* Content View: Split View vs Full Grid View */}
        {viewMode === 'split' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start min-w-0">
            {/* Left 6 cols: Provider Cards List */}
            <div className={`min-w-0 w-full overflow-x-hidden lg:col-span-6 space-y-4 max-h-[750px] overflow-y-auto pr-0 lg:pr-2 scrollbar-thin scrollbar-thumb-slate-200 dark:scrollbar-thumb-slate-800 ${mobileView === 'map' ? 'hidden lg:block' : 'block'}`}>
              {loading ? (
                <div className="space-y-4">
                  {[0, 1, 2].map((idx) => (
                    <div
                      key={idx}
                      className="h-40 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 animate-pulse"
                    >
                      <div className="flex items-center gap-3 mb-3">
                        <div className="w-10 h-10 rounded-xl bg-slate-200 dark:bg-slate-800" />
                        <div className="space-y-2 flex-1">
                          <div className="h-4 w-48 bg-slate-200 dark:bg-slate-800 rounded" />
                          <div className="h-3 w-32 bg-slate-200 dark:bg-slate-800 rounded" />
                        </div>
                      </div>
                      <div className="h-3 w-full bg-slate-200 dark:bg-slate-800 rounded mb-2" />
                      <div className="h-3 w-2/3 bg-slate-200 dark:bg-slate-800 rounded" />
                    </div>
                  ))}
                </div>
              ) : errorState ? (
                <div className="bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900/50 rounded-3xl p-10 text-center">
                  <AlertCircle className="w-9 h-9 text-amber-500 mx-auto mb-3" />
                  <h3 className="font-heading font-bold text-slate-900 dark:text-white text-base">
                    {errorState.isDatabaseUnavailable
                      ? 'Service Listings Temporarily Unavailable'
                      : 'Unable to Load Providers'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                    {errorState.message}
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-4"
                    leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                    onClick={() => setReloadNonce((n) => n + 1)}
                  >
                    Retry Search
                  </Button>
                </div>
              ) : providers.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-10 text-center">
                  <h3 className="font-heading font-bold text-slate-800 dark:text-slate-200 text-base">
                    {debouncedSearchQuery
                      ? `No verified providers found for "${debouncedSearchQuery}"`
                      : selectedCategory !== 'all'
                      ? 'No verified providers in this category yet'
                      : currentLocality.name !== 'All Mumbai'
                      ? `No verified providers in ${currentLocality.name}`
                      : 'No verified providers found'}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                    Try exploring another Mumbai locality, clearing category filters, or searching a different service.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-4"
                    onClick={handleResetFilters}
                  >
                    Clear Filters &amp; Show All Mumbai
                  </Button>
                </div>
              ) : (
                providers.map((p) => {
                  const isSelected = selectedProviderId === p.id;
                  return (
                    <motion.div
                      key={p.id}
                      onMouseEnter={() => setSelectedProviderId(p.id)}
                      className={`w-full max-w-full box-border overflow-hidden p-4 rounded-2xl border transition-all cursor-pointer lg:hover:-translate-y-0.5 hover:shadow-elevation-2 ${
                        isSelected
                          ? 'border-[#17243A] dark:border-[#E9A23B] bg-[#F8F6F1] dark:bg-[#17243A] ring-2 ring-[#E9A23B]/40 shadow-elevation-2'
                          : 'border-[#E6E8EB] dark:border-[#233B5D] bg-white dark:bg-[#141F30] hover:border-[#233B5D]/40'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2.5 sm:gap-3 mb-2 min-w-0 w-full">
                        <div className="flex items-start gap-2.5 flex-1 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-[#17243A] dark:bg-[#233B5D] text-white font-extrabold flex items-center justify-center text-base shrink-0 shadow-xs">
                            {(p.businessName || 'P').charAt(0).toUpperCase()}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <h3 className="font-heading font-bold text-[#17243A] dark:text-white text-sm sm:text-base leading-snug line-clamp-2 sm:line-clamp-1 break-words [overflow-wrap:anywhere] min-w-0">
                                {p.businessName || 'Service Provider'}
                              </h3>
                              {p.isVerified && <ShieldCheck className="w-4 h-4 text-[#25845A] shrink-0" />}
                            </div>
                            <span className="text-[11px] text-[#566173] dark:text-[#A9B4C6] flex items-start gap-1 min-w-0 mt-0.5">
                              <MapPin className="w-3 h-3 text-[#82978A] shrink-0 mt-0.5" />
                              <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">
                                {p.address || p.city || CITY_CONFIG.name}
                                {p.distanceKm !== undefined &&
                                  p.distanceKm !== null &&
                                  Number.isFinite(Number(p.distanceKm)) && (
                                    <strong className="text-[#17243A] dark:text-[#E9A23B] ml-1 whitespace-nowrap">
                                      ({Number(p.distanceKm).toFixed(1)} km away)
                                    </strong>
                                  )}
                              </span>
                            </span>
                          </div>
                        </div>

                        <div className="text-right shrink-0 pl-1">
                          <div className="text-sm sm:text-base font-extrabold text-[#17243A] dark:text-white whitespace-nowrap">
                            ₹{p.hourlyRate}
                          </div>
                          <span className="block text-[10px] text-[#687385] whitespace-nowrap">starting</span>
                        </div>
                      </div>

                      <p className="text-xs text-[#566173] dark:text-[#A9B4C6] line-clamp-2 mb-3 break-words [overflow-wrap:anywhere]">
                        {p.bio}
                      </p>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#E6E8EB] dark:border-[#233B5D] text-xs min-w-0">
                        <div className="flex items-center gap-1 font-bold text-[#8A5A10] dark:text-[#E9A23B] bg-[#FDF6EA] dark:bg-[#E9A23B]/15 px-2.5 py-0.5 rounded-lg shrink-0">
                          <Star className="w-3.5 h-3.5 fill-[#E9A23B] text-[#E9A23B]" />
                          {p.ratingCount > 0 ? (
                            <>
                              <span>{Number(p.ratingAverage).toFixed(1)}</span>
                              <span className="text-[10px] text-[#687385] font-normal">({p.ratingCount})</span>
                            </>
                          ) : (
                            <span className="text-[10px] text-[#566173] dark:text-[#A9B4C6] font-semibold">New</span>
                          )}
                        </div>

                        <Link href={`/providers/${p.id}`} className="shrink-0">
                          <Button variant="primary" size="sm" className="min-h-[44px] sm:min-h-0 whitespace-nowrap" rightIcon={<ChevronRight className="w-3.5 h-3.5" />}>
                            View Slots
                          </Button>
                        </Link>
                      </div>
                    </motion.div>
                  );
                })
              )}
            </div>

            {/* Right 6 cols: Sticky Interactive Leaflet Map */}
            <div className={`lg:col-span-6 lg:sticky lg:top-24 relative ${mobileView === 'list' ? 'hidden lg:block' : 'block'}`}>
              <ProviderMap
                providers={providers as any}
                selectedProviderId={selectedProviderId}
                onSelectProvider={(id) => setSelectedProviderId(id)}
                userLocation={userCoords}
                radiusKm={radiusKm}
                showUserRadius={currentLocality.slug === 'gps' || sortBy === 'nearest'}
                className="h-[460px] sm:h-[620px] w-full rounded-2xl sm:rounded-3xl"
                onLocalityChange={(loc) => {
                  setCurrentLocality(loc);
                  setUserCoords({ lat: loc.lat, lng: loc.lng });
                  setPage(1);
                }}
              />

              {/* Selected Provider Bottom Peek Card on Mobile Map */}
              {selectedProviderId && (
                (() => {
                  const selectedProv = providers.find((p) => p.id === selectedProviderId);
                  if (!selectedProv) return null;
                  return (
                    <div className="lg:hidden absolute bottom-3 inset-x-3 z-[1000]">
                      <div className="w-full max-w-full box-border overflow-hidden p-3.5 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-800 shadow-xl flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 flex-1 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-brand-600 text-white font-extrabold flex items-center justify-center shrink-0">
                            {(selectedProv.businessName || 'P').charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0 flex-1 text-left">
                            <h4 className="font-heading font-bold text-xs text-slate-900 dark:text-white truncate">
                              {selectedProv.businessName}
                            </h4>
                            <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                              <span className="font-bold text-amber-500 flex items-center gap-0.5 shrink-0">
                                <Star className="w-3 h-3 fill-amber-500" />
                                {selectedProv.ratingAverage}
                              </span>
                              <span>•</span>
                              <span className="font-extrabold text-slate-900 dark:text-white whitespace-nowrap">
                                ₹{selectedProv.hourlyRate}/hr
                              </span>
                            </div>
                          </div>
                        </div>
                        <Link href={`/providers/${selectedProv.id}`} className="shrink-0">
                          <Button variant="primary" size="sm" className="h-9 px-3 text-xs">
                            Book
                          </Button>
                        </Link>
                      </div>
                    </div>
                  );
                })()
              )}
            </div>
          </div>
        ) : (
          /* Grid View (Full Width with Immersive Photo Cards) */
          loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="h-[340px] rounded-2xl bg-slate-200/70 dark:bg-slate-800/70 animate-pulse border border-slate-200 dark:border-slate-800"
                />
              ))}
            </div>
          ) : errorState ? (
            <div className="bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900/50 rounded-3xl p-10 text-center">
              <AlertCircle className="w-9 h-9 text-amber-500 mx-auto mb-3" />
              <h3 className="font-heading font-bold text-slate-900 dark:text-white text-base">
                {errorState.isDatabaseUnavailable
                  ? 'Service Listings Temporarily Unavailable'
                  : 'Unable to Load Providers'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                {errorState.message}
              </p>
              <Button
                variant="outline"
                size="sm"
                className="mt-4"
                leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                onClick={() => setReloadNonce((n) => n + 1)}
              >
                Retry Search
              </Button>
            </div>
          ) : providers.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-10 text-center">
              <h3 className="font-heading font-bold text-slate-800 dark:text-slate-200 text-base">
                No verified providers match your filters
              </h3>
              <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                Try exploring another category or Mumbai locality.
              </p>
              <Button variant="outline" size="sm" className="mt-4" onClick={handleResetFilters}>
                Clear Filters
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {providers.map((p, idx) => (
                <ProviderPhotoCard
                  key={p.id}
                  id={p.id}
                  businessName={p.businessName}
                  name={p.name || p.businessName}
                  categoryName={p.category?.name || 'Local Service'}
                  locality={p.address ? p.address.split(',')[0] : p.city || 'Mumbai'}
                  hourlyRate={p.hourlyRate}
                  ratingAverage={p.ratingAverage || 0}
                  ratingCount={p.ratingCount || 0}
                  bayesianRating={p.bayesianRating || 0}
                  image={p.avatarUrl || null}
                  isVerified={p.isVerified}
                  isFeatured={p.isFeatured}
                  distanceKm={
                    p.distanceKm !== undefined &&
                    p.distanceKm !== null &&
                    Number.isFinite(Number(p.distanceKm))
                      ? Number(Number(p.distanceKm).toFixed(1))
                      : undefined
                  }
                />
              ))}
            </div>
          )
        )}

        {/* Pagination Controls */}
        {totalPages > 1 && !loading && !errorState && (
          <div className="flex items-center justify-center gap-3 mt-8">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              Page {page} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </Button>
          </div>
        )}

        {/* Mobile Floating View Switcher Pill (List <-> Map) */}
        {viewMode === 'split' && (
          <button
            type="button"
            onClick={() => setMobileView(mobileView === 'list' ? 'map' : 'list')}
            aria-label={`Switch to ${mobileView === 'list' ? 'map' : 'list'} view`}
            className="lg:hidden fixed bottom-20 left-1/2 -translate-x-1/2 z-[45] px-5 py-2.5 rounded-full bg-[#17243A] dark:bg-[#E9A23B] text-white dark:text-[#17243A] shadow-elevation-3 border border-white/15 font-extrabold text-xs flex items-center gap-2 active:scale-95 transition-all touch-manipulation"
          >
            {mobileView === 'list' ? (
              <>
                <MapIcon className="w-4 h-4 text-[#E9A23B] dark:text-[#17243A]" />
                <span>Map View</span>
              </>
            ) : (
              <>
                <Grid className="w-4 h-4 text-[#E9A23B] dark:text-[#17243A]" />
                <span>List View</span>
              </>
            )}
          </button>
        )}

        {/* Mobile Animated Filter Drawer */}
        <MobileFilterDrawer
          isOpen={isMobileFilterOpen}
          onClose={() => setIsMobileFilterOpen(false)}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
          sortBy={sortBy}
          onSelectSortBy={setSortBy}
          radiusKm={radiusKm}
          onSelectRadiusKm={setRadiusKm}
          minRating={minRating}
          onSelectMinRating={setMinRating}
          maxPrice={maxPrice}
          onSelectMaxPrice={setMaxPrice}
          totalResults={totalResults}
          onResetFilters={handleResetFilters}
          activeFiltersCount={activeFiltersCount}
        />
      </main>

      {/* Footer */}
      <Footer />
    </div>
  );
}

export default function ProvidersListPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
          <div className="flex flex-col items-center gap-2 text-xs font-semibold text-slate-500">
            <div className="w-8 h-8 border-3 border-brand-500 border-t-transparent rounded-full animate-spin" />
            <span>Loading Providers & Spatial Map...</span>
          </div>
        </div>
      }
    >
      <ProvidersListContent />
    </React.Suspense>
  );
}
