'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, RotateCcw, Star, Check, SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export type ProviderSortOption =
  | 'nearest'
  | 'best_match'
  | 'top_rated'
  | 'price_asc'
  | 'price_desc'
  | 'most_reviewed'
  | 'recently_verified';

export interface MobileFilterDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
  sortBy: ProviderSortOption;
  onSelectSortBy: (sort: ProviderSortOption) => void;
  radiusKm: number;
  onSelectRadiusKm: (radius: number) => void;
  minRating: number;
  onSelectMinRating: (rating: number) => void;
  maxPrice: number;
  onSelectMaxPrice: (price: number) => void;
  totalResults: number;
  onResetFilters: () => void;
  activeFiltersCount: number;
}

const SORT_OPTIONS: { id: ProviderSortOption; label: string }[] = [
  { id: 'best_match', label: 'Best Match (Verified)' },
  { id: 'top_rated', label: 'Highest Rated' },
  { id: 'price_asc', label: 'Price: Low to High' },
  { id: 'price_desc', label: 'Price: High to Low' },
  { id: 'most_reviewed', label: 'Most Reviewed' },
  { id: 'recently_verified', label: 'Recently Verified' },
  { id: 'nearest', label: 'Nearest First' },
];

const RADIUS_OPTIONS = [5, 10, 15, 25];
const RATING_OPTIONS = [
  { val: 0, label: 'Any Rating' },
  { val: 4.0, label: '4.0+ ★' },
  { val: 4.5, label: '4.5+ ★' },
  { val: 4.8, label: '4.8+ ★' },
];
const PRICE_OPTIONS = [
  { val: 500, label: 'Up to ₹500/hr' },
  { val: 1000, label: 'Up to ₹1,000/hr' },
  { val: 1500, label: 'Up to ₹1,500/hr' },
  { val: 2000, label: 'Any Price' },
];

export function MobileFilterDrawer({
  isOpen,
  onClose,
  selectedCategory,
  onSelectCategory,
  sortBy,
  onSelectSortBy,
  radiusKm,
  onSelectRadiusKm,
  minRating,
  onSelectMinRating,
  maxPrice,
  onSelectMaxPrice,
  totalResults,
  onResetFilters,
  activeFiltersCount,
}: MobileFilterDrawerProps) {
  // Lock body scroll when drawer is open
  React.useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  // Handle ESC key to close
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          {/* Backdrop Blur */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
            aria-hidden="true"
          />

          {/* Bottom Sheet Drawer */}
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            role="dialog"
            aria-modal="true"
            aria-label="Filter providers"
            className="fixed inset-x-0 bottom-0 z-50 max-h-[85vh] flex flex-col bg-white dark:bg-[#141F30] rounded-t-[24px] border-t border-[#E6E8EB] dark:border-[#233B5D] shadow-2xl overflow-hidden pb-safe"
          >
            {/* Grab Handle */}
            <div className="pt-3 pb-1 flex justify-center">
              <div className="w-12 h-1.5 rounded-full bg-[#E6E8EB] dark:bg-[#233B5D]" />
            </div>

            {/* Header */}
            <div className="px-5 py-3 border-b border-[#E6E8EB] dark:border-[#233B5D] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[#17243A] dark:text-[#E9A23B]" />
                <h2 className="font-heading font-extrabold text-base text-[#17243A] dark:text-white">
                  Filter & Sort
                </h2>
                {activeFiltersCount > 0 && (
                  <Badge variant="accent" size="sm" className="bg-[#E9A23B] text-[#17243A] border-transparent">
                    {activeFiltersCount} active
                  </Badge>
                )}
              </div>

              <div className="flex items-center gap-2">
                {activeFiltersCount > 0 && (
                  <button
                    type="button"
                    onClick={onResetFilters}
                    className="text-xs font-semibold text-[#17243A] dark:text-[#E9A23B] hover:underline flex items-center gap-1 min-h-[44px] px-2"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close filters"
                  className="w-11 h-11 rounded-full flex items-center justify-center text-[#566173] hover:text-[#17243A] dark:hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Scrollable Filters Body */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6 text-left">
              {/* 1. Sort By */}
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-[#687385] mb-2.5">
                  Sort By
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {SORT_OPTIONS.map((opt) => {
                    const isSelected = sortBy === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onSelectSortBy(opt.id)}
                        className={`p-3 rounded-xl text-xs font-bold text-left transition-all min-h-[46px] flex items-center justify-between border ${
                          isSelected
                            ? 'bg-[#17243A] dark:bg-[#E9A23B] border-[#17243A] dark:border-[#E9A23B] text-white dark:text-[#17243A] shadow-xs'
                            : 'bg-[#F8F6F1] dark:bg-[#0D1522] border-[#E6E8EB] dark:border-[#233B5D] text-[#202938] dark:text-slate-200'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {isSelected && <Check className="w-4 h-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Search Radius */}
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-[#687385] mb-2.5">
                  Search Radius (from current locality)
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {RADIUS_OPTIONS.map((km) => {
                    const isSelected = radiusKm === km;
                    return (
                      <button
                        key={km}
                        type="button"
                        onClick={() => onSelectRadiusKm(km)}
                        className={`py-3 px-2 rounded-xl text-xs font-extrabold text-center transition-all min-h-[46px] border ${
                          isSelected
                            ? 'bg-[#17243A] dark:bg-[#E9A23B] text-white dark:text-[#17243A] border-[#17243A] dark:border-[#E9A23B] shadow-xs'
                            : 'bg-[#F8F6F1] dark:bg-[#0D1522] border-[#E6E8EB] dark:border-[#233B5D] text-[#202938] dark:text-slate-200'
                        }`}
                      >
                        {km} km
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. Minimum Rating */}
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-[#687385] mb-2.5">
                  Customer Rating
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {RATING_OPTIONS.map((opt) => {
                    const isSelected = minRating === opt.val;
                    return (
                      <button
                        key={opt.val}
                        type="button"
                        onClick={() => onSelectMinRating(opt.val)}
                        className={`p-3 rounded-xl text-xs font-bold text-left transition-all min-h-[46px] flex items-center justify-between border ${
                          isSelected
                            ? 'bg-[#FDF6EA] dark:bg-[#E9A23B]/20 border-[#E9A23B] text-[#8A5A10] dark:text-[#E9A23B]'
                            : 'bg-[#F8F6F1] dark:bg-[#0D1522] border-[#E6E8EB] dark:border-[#233B5D] text-[#202938] dark:text-slate-200'
                        }`}
                      >
                        <span className="flex items-center gap-1.5">
                          <Star className={`w-3.5 h-3.5 ${opt.val > 0 ? 'fill-[#E9A23B] text-[#E9A23B]' : 'text-[#687385]'}`} />
                          {opt.label}
                        </span>
                        {isSelected && <Check className="w-4 h-4 text-[#E9A23B] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4. Maximum Hourly Budget */}
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-[#687385] mb-2.5">
                  Maximum Hourly Rate
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {PRICE_OPTIONS.map((opt) => {
                    const isSelected = maxPrice === opt.val;
                    return (
                      <button
                        key={opt.val}
                        type="button"
                        onClick={() => onSelectMaxPrice(opt.val)}
                        className={`p-3 rounded-xl text-xs font-bold text-left transition-all min-h-[46px] flex items-center justify-between border ${
                          isSelected
                            ? 'bg-[#17243A] dark:bg-[#E9A23B] border-[#17243A] dark:border-[#E9A23B] text-white dark:text-[#17243A]'
                            : 'bg-[#F8F6F1] dark:bg-[#0D1522] border-[#E6E8EB] dark:border-[#233B5D] text-[#202938] dark:text-slate-200'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {isSelected && <Check className="w-4 h-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Sticky Bottom Apply Button */}
            <div className="p-4 bg-white dark:bg-[#141F30] border-t border-[#E6E8EB] dark:border-[#233B5D]">
              <Button
                variant="amber"
                size="lg"
                onClick={onClose}
                className="w-full h-12 text-sm font-extrabold touch-manipulation"
              >
                Show {totalResults} Providers
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

