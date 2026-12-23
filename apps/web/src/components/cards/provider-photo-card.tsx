'use client';

import React, { useState, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Star, MapPin, ShieldCheck, ArrowRight, Clock, Award } from 'lucide-react';
import { calculate3DTilt } from '@/lib/motion';

export interface ProviderPhotoCardProps {
  id: string;
  businessName: string;
  name: string;
  categoryName: string;
  locality: string;
  distanceKm?: number;
  hourlyRate: number;
  ratingAverage: number;
  ratingCount: number;
  bayesianRating: number;
  image?: string | null;
  isVerified?: boolean;
  isFeatured?: boolean;
  nextAvailableSlot?: string;
}

export function ProviderPhotoCard({
  id,
  businessName,
  name,
  categoryName,
  locality,
  distanceKm,
  hourlyRate,
  ratingAverage,
  ratingCount,
  bayesianRating,
  image,
  isVerified = true,
  isFeatured = false,
  nextAvailableSlot,
}: ProviderPhotoCardProps) {
  const [tilt, setTilt] = useState({ rotateX: 0, rotateY: 0, glareX: 50, glareY: 50 });
  const [isHovered, setIsHovered] = useState(false);
  const [imgError, setImgError] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches) {
      setTilt(calculate3DTilt(e, 6));
    }
  };

  const isRenderableImageUrl = React.useMemo(() => {
    if (!image || typeof image !== 'string') return false;
    const trimmed = image.trim();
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
  }, [image]);

  const safeBusinessName = businessName || 'Service Provider';
  const safeRatingAverage = Number.isFinite(Number(ratingAverage)) ? Number(ratingAverage) : 0;
  const safeHourlyRate = Number.isFinite(Number(hourlyRate)) ? Number(hourlyRate) : 0;

  return (
    <Link
      href={`/providers/${id}`}
      aria-label={`View profile and book slots for ${safeBusinessName}, ${categoryName} in ${locality}, rated ${safeRatingAverage} stars, ₹${safeHourlyRate} per hour`}
      className="group block h-full select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded-3xl"
    >
      <div
        ref={cardRef}
        onMouseMove={handleMouseMove}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => {
          setIsHovered(false);
          setTilt({ rotateX: 0, rotateY: 0, glareX: 50, glareY: 50 });
        }}
        style={{
          transform: isHovered
            ? `perspective(1000px) rotateX(${tilt.rotateX}deg) rotateY(${tilt.rotateY}deg) translateY(-4px)`
            : 'perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0px)',
          transition: isHovered
            ? 'transform 0.12s ease-out, box-shadow 0.3s ease-out'
            : 'transform 0.5s ease-out, box-shadow 0.3s ease-out',
        }}
        className="relative w-full max-w-full box-border h-[390px] sm:h-[410px] rounded-3xl overflow-hidden border border-slate-200/90 dark:border-slate-800/80 bg-slate-900 shadow-lg group-hover:shadow-[0_12px_36px_rgba(99,102,241,0.25)] group-hover:border-brand-500/60 transition-all active:scale-[0.98] touch-manipulation"
      >
        {/* Cover Photo or Neutral BookWise Branded Placeholder */}
        {isRenderableImageUrl && !imgError ? (
          <Image
            src={image!}
            alt={`Photo of ${safeBusinessName}, ${categoryName} in ${locality}`}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            onError={() => setImgError(true)}
            className="object-cover transition-transform duration-700 ease-out group-hover:scale-108 group-hover:translate-y-[-2px]"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-brand-800 via-slate-900 to-slate-950 flex flex-col items-center justify-center">
            <div className="w-16 h-16 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center shadow-inner mb-2">
              <span className="text-2xl font-heading font-extrabold text-white/80">
                {safeBusinessName.charAt(0).toUpperCase()}
              </span>
            </div>
            <span className="text-[10px] font-semibold uppercase tracking-widest text-white/40">
              BookWise Verified
            </span>
          </div>
        )}

        {/* Contrast Scrim (WCAG AA Compliant) */}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/65 to-slate-950/25 pointer-events-none" />

        {/* Light glare effect */}
        {isHovered && (
          <div
            className="absolute inset-0 pointer-events-none transition-opacity duration-300"
            style={{
              background: `radial-gradient(circle at ${tilt.glareX}% ${tilt.glareY}%, rgba(255, 255, 255, 0.15) 0%, transparent 55%)`,
            }}
          />
        )}

        {/* Content Layer */}
        <div className="relative z-10 h-full p-4 sm:p-5 flex flex-col justify-between text-white">
          {/* Top Bar: Category Chip + Hourly Rate Pill */}
          <div className="flex items-start justify-between gap-2 min-w-0">
            <div className="flex flex-col gap-1.5 items-start min-w-0 flex-1">
              <span className="max-w-full truncate px-3 py-1 rounded-xl bg-white/15 dark:bg-slate-900/60 backdrop-blur-md border border-white/20 text-xs font-bold text-white shadow-sm">
                {categoryName}
              </span>
              {isFeatured && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/30 backdrop-blur-md border border-amber-400/40 text-[10px] font-bold text-amber-200 whitespace-nowrap">
                  <Award className="w-3 h-3 text-amber-300 shrink-0" /> Top Rated
                </span>
              )}
            </div>

            <div className="px-3 py-1 rounded-full bg-slate-950/80 backdrop-blur-md border border-white/20 text-xs font-extrabold text-brand-300 shadow-md whitespace-nowrap shrink-0">
              ₹{safeHourlyRate}/hr
            </div>
          </div>

          {/* Bottom Panel */}
          <div className="space-y-2.5 pt-4 transition-transform duration-300 group-hover:-translate-y-1">
            {/* Availability pill */}
            {nextAvailableSlot && (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-900/80 backdrop-blur-md border border-emerald-500/40 text-[10px] font-semibold text-emerald-300">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>Next slot: {nextAvailableSlot}</span>
              </div>
            )}

            <div>
              <div className="flex items-center gap-1.5">
                <h4 className="font-heading font-extrabold text-lg text-white group-hover:text-amber-300 transition-colors truncate">
                  {businessName}
                </h4>
                {isVerified && (
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                )}
              </div>
              {name && name !== businessName && (
                <p className="text-xs text-slate-300/90 font-medium">
                  Operated by {name}
                </p>
              )}
            </div>

            {/* Locality & Distance */}
            <div className="flex items-center gap-2 text-xs text-slate-300 min-w-0">
              <span className="flex items-center gap-1 min-w-0 flex-1">
                <MapPin className="w-3.5 h-3.5 text-accent-400 shrink-0" />
                <span className="truncate">{locality}</span>
              </span>
              {distanceKm !== undefined && (
                <>
                  <span className="shrink-0">&bull;</span>
                  <span className="text-slate-400 font-mono text-[11px] whitespace-nowrap shrink-0">{distanceKm} km away</span>
                </>
              )}
            </div>

            {/* Social Proof & CTA */}
            <div className="flex items-center justify-between pt-2.5 border-t border-white/15 text-xs">
              <div className="flex items-center gap-1.5 font-bold text-amber-300">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                {ratingCount > 0 ? (
                  <>
                    <span>{Number(ratingAverage).toFixed(1)}</span>
                    <span className="text-[11px] text-slate-400 font-normal">
                      ({ratingCount} reviews)
                    </span>
                  </>
                ) : (
                  <span className="text-[11px] text-slate-300 font-medium">New</span>
                )}
              </div>

              <div className="flex items-center gap-1 font-bold text-white group-hover:text-amber-300 transition-colors">
                <span>Book Slot</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-1" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}

