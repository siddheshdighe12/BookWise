'use client';

import * as React from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Star,
  MapPin,
  ChevronLeft,
  ChevronRight,
  Quote,
  Pause,
  Play,
  AlertCircle,
  RefreshCw,
  MessageSquareHeart,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ApiClient } from '@/lib/api';
import { formatIstDate } from '@/lib/dateTime';

export interface FeaturedReviewItem {
  id: string;
  rating: number;
  comment: string;
  customerName: string;
  locality: string;
  serviceTitle: string;
  providerId: string;
  providerBusinessName: string;
  isVerifiedVisit: boolean;
  createdAt: string;
}

function getInitials(name: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'BW';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function TestimonialCarousel() {
  const [reviews, setReviews] = React.useState<FeaturedReviewItem[]>([]);
  const [isLoading, setIsLoading] = React.useState<boolean>(true);
  const [errorState, setErrorState] = React.useState<{
    message: string;
    isDatabaseUnavailable: boolean;
  } | null>(null);
  const [reloadNonce, setReloadNonce] = React.useState<number>(0);
  const [current, setCurrent] = React.useState<number>(0);
  const [isPaused, setIsPaused] = React.useState<boolean>(false);

  React.useEffect(() => {
    let isMounted = true;
    async function loadFeaturedReviews() {
      setIsLoading(true);
      setErrorState(null);
      try {
        const res = await ApiClient.get<{ reviews: FeaturedReviewItem[]; total: number }>(
          '/reviews/featured?limit=6'
        );
        if (!isMounted) return;
        if (res.success && res.data) {
          const eligible = (res.data.reviews || []).filter(
            (r) => r.isVerifiedVisit === true
          );
          setReviews(eligible);
          setCurrent(0);
        } else {
          setReviews([]);
          const isDbUnavailable = res.error?.code === 'DATABASE_UNAVAILABLE';
          setErrorState({
            isDatabaseUnavailable: isDbUnavailable,
            message: isDbUnavailable
              ? 'Customer reviews are temporarily unavailable. Please try again in a few moments.'
              : res.error?.message || 'Unable to load customer reviews right now.',
          });
        }
      } catch {
        if (isMounted) {
          setReviews([]);
          setErrorState({
            isDatabaseUnavailable: true,
            message: 'Unable to reach review service. Please try again in a moment.',
          });
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadFeaturedReviews();
    return () => {
      isMounted = false;
    };
  }, [reloadNonce]);

  // Autoplay timer when multiple verified reviews exist
  React.useEffect(() => {
    if (isPaused || reviews.length <= 1) return;
    const interval = setInterval(() => {
      setCurrent((prev) => (prev + 1) % reviews.length);
    }, 5500);
    return () => clearInterval(interval);
  }, [isPaused, reviews.length]);

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto">
        <div className="h-[220px] rounded-2xl bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#233B5D] p-6 sm:p-8 animate-pulse flex flex-col justify-between">
          <div className="flex justify-between">
            <div className="h-4 w-44 bg-[#EFECE3] dark:bg-[#233B5D] rounded" />
            <div className="h-3 w-24 bg-[#EFECE3] dark:bg-[#233B5D] rounded" />
          </div>
          <div className="space-y-2">
            <div className="h-4 w-full bg-[#EFECE3] dark:bg-[#233B5D] rounded" />
            <div className="h-4 w-4/5 bg-[#EFECE3] dark:bg-[#233B5D] rounded" />
          </div>
          <div className="flex items-center justify-between pt-4 border-t border-[#E6E8EB] dark:border-[#233B5D]">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#EFECE3] dark:bg-[#233B5D]" />
              <div className="space-y-1.5">
                <div className="h-3.5 w-28 bg-[#EFECE3] dark:bg-[#233B5D] rounded" />
                <div className="h-3 w-20 bg-[#EFECE3] dark:bg-[#233B5D] rounded" />
              </div>
            </div>
            <div className="h-5 w-32 bg-[#EFECE3] dark:bg-[#233B5D] rounded-full" />
          </div>
        </div>
      </div>
    );
  }

  if (errorState) {
    return (
      <div className="max-w-4xl mx-auto">
        <Card className="p-8 border-[#E9A23B]/40 text-center bg-white dark:bg-[#141F30]">
          <AlertCircle className="w-8 h-8 text-[#E9A23B] mx-auto mb-3" />
          <h3 className="font-heading font-bold text-base text-[#17243A] dark:text-white">
            {errorState.isDatabaseUnavailable
              ? 'Customer Reviews Temporarily Unavailable'
              : 'Unable to Load Customer Reviews'}
          </h3>
          <p className="text-xs text-[#566173] dark:text-[#A9B4C6] mt-1 max-w-md mx-auto">
            {errorState.message}
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-4"
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
            onClick={() => setReloadNonce((n) => n + 1)}
          >
            Retry
          </Button>
        </Card>
      </div>
    );
  }

  if (reviews.length === 0) {
    return (
      <div className="max-w-4xl mx-auto">
        <Card className="p-8 sm:p-10 border-[#E6E8EB] dark:border-[#233B5D] text-center bg-white dark:bg-[#141F30]">
          <div className="w-12 h-12 rounded-2xl bg-[#F8F6F1] dark:bg-[#233B5D] border border-[#E6E8EB] dark:border-white/10 text-[#17243A] dark:text-[#E9A23B] flex items-center justify-center mx-auto mb-3">
            <MessageSquareHeart className="w-6 h-6" />
          </div>
          <h3 className="font-heading font-bold text-base sm:text-lg text-[#17243A] dark:text-white">
            Be among the first to share your BookWise experience.
          </h3>
          <p className="text-xs sm:text-sm text-[#566173] dark:text-[#A9B4C6] mt-1.5 max-w-md mx-auto">
            Only verified customers who have completed an appointment can publish a review here.
          </p>
          <div className="mt-5">
            <Link href="/providers">
              <Button variant="outline" size="sm">
                Explore Verified Providers
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  const safeIndex = current >= reviews.length ? 0 : current;
  const active = reviews[safeIndex];
  const starCount = Math.min(5, Math.max(1, Math.round(active.rating)));

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label="Verified customer reviews from Mumbai"
      className="relative max-w-4xl mx-auto focus-within:[--carousel-focus:1]"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
    >
      <div
        className="relative min-h-[260px] sm:min-h-[220px] flex items-center justify-center"
        aria-live={isPaused ? 'polite' : 'off'}
        aria-atomic="true"
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={active.id}
            initial={{ opacity: 0, scale: 0.94, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: -15 }}
            transition={{ type: 'spring', stiffness: 300, damping: 25 }}
            className="w-full"
          >
            <Card className="p-6 sm:p-8 border-[#E6E8EB] dark:border-[#233B5D] shadow-elevation-2 relative overflow-hidden bg-white dark:bg-[#141F30]">
              <Quote className="absolute top-4 right-6 w-14 h-14 text-[#F8F6F1] dark:text-[#233B5D]/40 -z-0 pointer-events-none" />

              <div className="relative z-10">
                {/* Rating & Service */}
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <div className="flex items-center gap-1 text-[#E9A23B]">
                    {Array.from({ length: starCount }).map((_, idx) => (
                      <Star key={idx} className="w-4 h-4 fill-[#E9A23B]" />
                    ))}
                    <span className="text-xs font-bold text-[#17243A] dark:text-white ml-1.5">
                      {active.serviceTitle}
                      {active.providerBusinessName ? ` • ${active.providerBusinessName}` : ''}
                    </span>
                  </div>

                  <span className="text-xs text-[#687385] dark:text-[#A9B4C6] font-medium">
                    {formatIstDate(active.createdAt)}
                  </span>
                </div>

                {/* Comment */}
                <p className="text-sm sm:text-base text-[#202938] dark:text-slate-200 leading-relaxed mb-6">
                  &ldquo;{active.comment}&rdquo;
                </p>

                {/* Author Info */}
                <div className="pt-4 border-t border-[#E6E8EB] dark:border-[#233B5D] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#17243A] text-white font-extrabold flex items-center justify-center text-sm shadow-sm shrink-0">
                      {getInitials(active.customerName)}
                    </div>
                    <div>
                      <div className="text-sm font-bold text-[#17243A] dark:text-white">
                        {active.customerName}
                      </div>
                      <div className="text-xs text-[#566173] dark:text-[#A9B4C6] flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-[#82978A] shrink-0" />
                        <span>{active.locality}</span>
                      </div>
                    </div>
                  </div>

                  {active.isVerifiedVisit && (
                    <Badge variant="success" size="sm">
                      Verified Customer Visit
                    </Badge>
                  )}
                </div>
              </div>
            </Card>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Controls & Indicator Dots (when multiple reviews exist) */}
      {reviews.length > 1 && (
        <div className="flex items-center justify-between mt-6 px-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Previous review"
              onClick={() =>
                setCurrent((prev) => (prev === 0 ? reviews.length - 1 : prev - 1))
              }
              className="w-9 h-9 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center hover:border-brand-500 hover:text-brand-600 transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <button
              type="button"
              aria-label={isPaused ? 'Resume review autoplay' : 'Pause review autoplay'}
              aria-pressed={isPaused}
              onClick={() => setIsPaused((prev) => !prev)}
              className="w-9 h-9 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center hover:border-brand-500 hover:text-brand-600 transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              {isPaused ? (
                <Play className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
              ) : (
                <Pause className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          <div className="flex items-center gap-2" role="tablist" aria-label="Review slides">
            {reviews.map((rev, idx) => (
              <button
                key={rev.id}
                type="button"
                role="tab"
                aria-selected={safeIndex === idx}
                aria-label={`Go to slide ${idx + 1} of ${reviews.length}`}
                onClick={() => setCurrent(idx)}
                className={`h-2.5 rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                  safeIndex === idx
                    ? 'w-7 bg-brand-600 dark:bg-brand-500'
                    : 'w-2.5 bg-slate-300 dark:bg-slate-700 hover:bg-slate-400'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            aria-label="Next review"
            onClick={() => setCurrent((prev) => (prev + 1) % reviews.length)}
            className="w-9 h-9 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center hover:border-brand-500 hover:text-brand-600 transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
