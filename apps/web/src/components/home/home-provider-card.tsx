'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Star, MapPin, ShieldCheck, ArrowRight } from 'lucide-react';

export interface HomeProviderCardProps {
  id: string;
  businessName: string;
  categoryName: string;
  locality: string;
  hourlyRate?: number | null;
  ratingAverage: number;
  ratingCount: number;
  avatarUrl?: string | null;
  isVerified?: boolean;
  priority?: boolean;
}

function isAllowedImageUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'images.unsplash.com' || parsed.hostname.endsWith('.supabase.co'))
    );
  } catch {
    return false;
  }
}

export function HomeProviderCard({
  id,
  businessName,
  categoryName,
  locality,
  hourlyRate,
  ratingAverage,
  ratingCount,
  avatarUrl,
  isVerified = true,
  priority = false,
}: HomeProviderCardProps) {
  const [imgError, setImgError] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const safeName = businessName || 'Service Provider';
  const hasPhoto = isAllowedImageUrl(avatarUrl) && !imgError;
  const numericRate = Number(hourlyRate);
  const hasHourlyRate = Number.isFinite(numericRate) && numericRate > 0;
  const numericRating = Number(ratingAverage);
  const hasReviews = ratingCount > 0 && Number.isFinite(numericRating) && numericRating > 0;

  return (
    <Link
      href={`/providers/${id}`}
      aria-label={`View profile and book slots for ${safeName}, ${categoryName} in ${locality}`}
      className="group flex flex-col h-full w-full max-w-full box-border rounded-2xl bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#233B5D] overflow-hidden shadow-elevation-1 hover:shadow-elevation-2 hover:border-[#233B5D]/40 dark:hover:border-[#E9A23B]/50 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#233B5D]"
    >
      {/* Top Business Photo or Clean Editorial Monogram Surface (Explicit 16:10 Frame) */}
      <div className="relative aspect-[16/10] w-full bg-[#17243A] overflow-hidden shrink-0">
        {hasPhoto ? (
          <>
            {!imgLoaded && (
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-[#17243A] animate-pulse flex items-center justify-center"
              >
                <span className="font-heading font-extrabold text-xl text-white/40">
                  {safeName.charAt(0).toUpperCase()}
                </span>
              </div>
            )}
            <Image
              src={avatarUrl!}
              alt={`${safeName} — ${categoryName} in ${locality}`}
              fill
              priority={priority}
              sizes="(max-width: 640px) 78vw, (max-width: 1024px) 50vw, 25vw"
              onLoad={() => setImgLoaded(true)}
              onError={() => setImgError(true)}
              className={`object-cover transition-all duration-500 ease-out group-hover:scale-105 ${
                imgLoaded ? 'opacity-100' : 'opacity-0'
              }`}
            />
          </>
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#17243A] to-[#233B5D] flex flex-col items-center justify-center">
            <div className="w-14 h-14 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center mb-2">
              <span className="font-heading font-extrabold text-xl text-white">
                {safeName.charAt(0).toUpperCase()}
              </span>
            </div>
            <span className="text-[11px] font-semibold tracking-wider uppercase text-white/60">
              Verified Provider
            </span>
          </div>
        )}

        {/* Top Category Pill */}
        <div className="absolute top-3 left-3 max-w-[calc(100%-6.5rem)]">
          <span className="inline-block max-w-full truncate px-2.5 py-1 rounded-lg bg-white/95 dark:bg-[#17243A]/95 text-[#17243A] dark:text-[#F8F6F1] border border-[#E6E8EB] dark:border-white/15 text-[11px] font-semibold shadow-sm">
            {categoryName}
          </span>
        </div>

        {/* Hourly Rate Pill when present in DB */}
        {hasHourlyRate && (
          <div className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-[#17243A] text-white border border-white/15 text-xs font-bold shadow-sm whitespace-nowrap">
            ₹{numericRate.toLocaleString('en-IN')}/hr
          </div>
        )}
      </div>

      {/* Card Body */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3.5 min-w-0">
        <div className="space-y-2 min-w-0">
          {isVerified && (
            <span
              title="Admin Verified"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#ECF6F1] dark:bg-[#25845A]/20 text-[#25845A] dark:text-[#6EE7B7] text-[11px] font-semibold"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Admin Verified</span>
            </span>
          )}

          <h3 className="font-heading font-bold text-base sm:text-lg leading-snug text-[#17243A] dark:text-white group-hover:text-[#233B5D] dark:group-hover:text-[#E9A23B] transition-colors line-clamp-2">
            {safeName}
          </h3>

          <div className="flex items-center gap-1.5 text-xs text-[#566173] dark:text-[#A9B4C6] min-w-0">
            <MapPin className="w-3.5 h-3.5 text-[#82978A] shrink-0" />
            <span className="truncate">{locality}</span>
          </div>
        </div>

        {/* Real Review Summary & CTA */}
        <div className="pt-3 border-t border-[#E6E8EB] dark:border-[#233B5D] flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-[#202938] dark:text-[#F8F6F1]">
            <Star className="w-3.5 h-3.5 fill-[#E9A23B] text-[#E9A23B] shrink-0" />
            {hasReviews ? (
              <span>
                {numericRating.toFixed(1)}{' '}
                <span className="text-[#687385] dark:text-[#A9B4C6] font-normal">
                  ({ratingCount})
                </span>
              </span>
            ) : (
              <span className="text-[#566173] dark:text-[#A9B4C6] font-medium">
                New on BookWise
              </span>
            )}
          </div>

          <span className="inline-flex items-center gap-1 font-bold text-[#17243A] dark:text-[#E9A23B] whitespace-nowrap">
            <span>Book Slot</span>
            <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
          </span>
        </div>
      </div>
    </Link>
  );
}
