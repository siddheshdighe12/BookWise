'use client';

import React, { useState, useRef, useTransition } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Star, MapPin } from 'lucide-react';
import { calculate3DTilt } from '@/lib/motion';

export interface CategoryCardProps {
  slug: string;
  title: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  image: string;
  badge: string; // e.g. "from ₹350/hr"
  popular: string[];
  colorTheme?: 'amber' | 'blue' | 'emerald' | 'purple' | 'rose' | 'cyan' | 'indigo';
  ratingAverage?: number;
  providerCount?: number;
  availableArea?: string;
  avatarSeeds?: { name: string; bg: string }[];
  priority?: boolean;
}

const THEME_STYLES: Record<
  string,
  {
    glow: string;
    border: string;
    tint: string;
    badgeBg: string;
    iconBg: string;
  }
> = {
  amber: {
    glow: 'group-hover:shadow-[0_12px_36px_rgba(245,158,11,0.28)]',
    border: 'group-hover:border-amber-400/60',
    tint: 'from-amber-950/40 via-amber-950/10 to-transparent',
    badgeBg: 'bg-amber-400/20 text-amber-200 border-amber-400/30',
    iconBg: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
  },
  blue: {
    glow: 'group-hover:shadow-[0_12px_36px_rgba(59,130,246,0.28)]',
    border: 'group-hover:border-blue-400/60',
    tint: 'from-blue-950/40 via-blue-950/10 to-transparent',
    badgeBg: 'bg-blue-400/20 text-blue-200 border-blue-400/30',
    iconBg: 'bg-blue-500/20 text-blue-300 border-blue-400/40',
  },
  emerald: {
    glow: 'group-hover:shadow-[0_12px_36px_rgba(16,185,129,0.28)]',
    border: 'group-hover:border-emerald-400/60',
    tint: 'from-emerald-950/40 via-emerald-950/10 to-transparent',
    badgeBg: 'bg-emerald-400/20 text-emerald-200 border-emerald-400/30',
    iconBg: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
  },
  purple: {
    glow: 'group-hover:shadow-[0_12px_36px_rgba(168,85,247,0.28)]',
    border: 'group-hover:border-purple-400/60',
    tint: 'from-purple-950/40 via-purple-950/10 to-transparent',
    badgeBg: 'bg-purple-400/20 text-purple-200 border-purple-400/30',
    iconBg: 'bg-purple-500/20 text-purple-300 border-purple-400/40',
  },
  rose: {
    glow: 'group-hover:shadow-[0_12px_36px_rgba(244,63,94,0.28)]',
    border: 'group-hover:border-rose-400/60',
    tint: 'from-rose-950/40 via-rose-950/10 to-transparent',
    badgeBg: 'bg-rose-400/20 text-rose-200 border-rose-400/30',
    iconBg: 'bg-rose-500/20 text-rose-300 border-rose-400/40',
  },
  cyan: {
    glow: 'group-hover:shadow-[0_12px_36px_rgba(6,182,212,0.28)]',
    border: 'group-hover:border-cyan-400/60',
    tint: 'from-cyan-950/40 via-cyan-950/10 to-transparent',
    badgeBg: 'bg-cyan-400/20 text-cyan-200 border-cyan-400/30',
    iconBg: 'bg-cyan-500/20 text-cyan-300 border-cyan-400/40',
  },
  indigo: {
    glow: 'group-hover:shadow-[0_12px_36px_rgba(99,102,241,0.28)]',
    border: 'group-hover:border-indigo-400/60',
    tint: 'from-indigo-950/40 via-indigo-950/10 to-transparent',
    badgeBg: 'bg-indigo-400/20 text-indigo-200 border-indigo-400/30',
    iconBg: 'bg-indigo-500/20 text-indigo-300 border-indigo-400/40',
  },
};

export function CategoryCard({
  slug,
  title,
  desc,
  icon: IconComponent,
  image,
  badge,
  popular,
  colorTheme = 'indigo',
  ratingAverage = 4.88,
  providerCount = 120,
  availableArea = 'Andheri',
  avatarSeeds = [
    { name: 'RS', bg: 'bg-amber-600' },
    { name: 'MP', bg: 'bg-blue-600' },
    { name: 'SD', bg: 'bg-emerald-600' },
  ],
  priority = false,
}: CategoryCardProps) {
  const [tilt, setTilt] = useState({ rotateX: 0, rotateY: 0, glareX: 50, glareY: 50 });
  const [isHovered, setIsHovered] = useState(false);
  const [imgError, setImgError] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  const theme = THEME_STYLES[colorTheme] || THEME_STYLES.indigo;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    // Only apply 3D tilt on fine pointer (desktop) devices
    if (typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches) {
      const calculated = calculate3DTilt(e, 7);
      setTilt(calculated);
    }
  };

  const handleMouseEnter = () => {
    setIsHovered(true);
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    setTilt({ rotateX: 0, rotateY: 0, glareX: 50, glareY: 50 });
  };

  return (
    <Link
      href={`/providers?category=${slug}`}
      aria-label={`Explore ${title} services, ${badge}, ${providerCount}+ verified providers, available today in ${availableArea}`}
      className="group block h-full select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded-3xl"
    >
      <div
        ref={cardRef}
        onMouseMove={handleMouseMove}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        style={{
          transform: isHovered
            ? `perspective(1000px) rotateX(${tilt.rotateX}deg) rotateY(${tilt.rotateY}deg) translateY(-4px)`
            : 'perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0px)',
          transition: isHovered
            ? 'transform 0.12s ease-out, box-shadow 0.3s ease-out'
            : 'transform 0.5s ease-out, box-shadow 0.3s ease-out',
        }}
        className={`relative h-[400px] sm:h-[430px] rounded-3xl overflow-hidden border border-slate-200/90 dark:border-slate-800/80 bg-slate-900 transition-all active:scale-[0.98] touch-manipulation ${theme.glow} ${theme.border} shadow-lg`}
      >
        {/* ======================================================== */}
        {/* 1. BACKGROUND PHOTO LAYER                                */}
        {/* ======================================================== */}
        {!imgError ? (
          <Image
            src={image}
            alt={`Professional ${title} services in Mumbai`}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            priority={priority}
            onError={() => setImgError(true)}
            className="object-cover transition-transform duration-700 ease-out group-hover:scale-108 group-hover:translate-y-[-2px]"
          />
        ) : (
          /* Graceful Fallback (Gradient + Pattern + Large Watermark) */
          <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 flex items-center justify-center overflow-hidden">
            <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:16px_16px]" />
            <IconComponent className="w-48 h-48 text-white/5 absolute -right-8 -bottom-8 pointer-events-none" />
          </div>
        )}

        {/* ======================================================== */}
        {/* 2. CONTRAST SCRIM & COLOR TINT (WCAG AA ≥ 4.5:1)         */}
        {/* ======================================================== */}
        {/* Dark-to-transparent gradient scrim */}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/65 to-slate-950/25 pointer-events-none" />

        {/* Subtle category-colored ambient tint */}
        <div className={`absolute inset-0 bg-gradient-to-br ${theme.tint} pointer-events-none`} />

        {/* Moving light-reflection glare (desktop only) */}
        {isHovered && (
          <div
            className="absolute inset-0 pointer-events-none transition-opacity duration-300"
            style={{
              background: `radial-gradient(circle at ${tilt.glareX}% ${tilt.glareY}%, rgba(255, 255, 255, 0.16) 0%, transparent 55%)`,
            }}
          />
        )}

        {/* ======================================================== */}
        {/* 3. CARD CONTENT (LAYERED ON TOP)                         */}
        {/* ======================================================== */}
        <div className="relative z-10 h-full p-4 sm:p-6 flex flex-col justify-between text-white">
          {/* Top Bar: Glass Icon Chip + Price Pill */}
          <div className="flex items-center justify-between gap-3">
            {/* Top-Left: Glass-style Icon Chip */}
            <div
              className={`w-10 h-10 rounded-2xl ${theme.iconBg} backdrop-blur-md border flex items-center justify-center shadow-md transition-transform duration-300 group-hover:scale-110`}
            >
              <IconComponent className="w-5 h-5" />
            </div>

            {/* Top-Right: Price Pill */}
            <div
              className={`px-3 py-1 rounded-full ${theme.badgeBg} backdrop-blur-md border text-xs font-bold shadow-md tracking-tight`}
            >
              {badge}
            </div>
          </div>

          {/* Bottom Content Panel (Gently lifts on hover) */}
          <div className="space-y-2.5 sm:space-y-3 pt-3 sm:pt-4 transition-transform duration-300 group-hover:-translate-y-1">
            {/* Availability Badge: Pulsing Green Dot + Locality */}
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900/80 backdrop-blur-md border border-emerald-500/40 text-[11px] font-semibold text-emerald-300 shadow-xs">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
              <span>Available today in {availableArea}</span>
            </div>

            {/* Title & One-line Description */}
            <div>
              <h3 className="font-heading font-extrabold text-xl sm:text-2xl text-white tracking-tight drop-shadow-md group-hover:text-amber-300 transition-colors">
                {title}
              </h3>
              <p className="text-xs sm:text-sm text-slate-200/90 line-clamp-2 mt-1 leading-relaxed drop-shadow-sm font-normal">
                {desc}
              </p>
            </div>

            {/* Row of 2-3 Popular Service Tags as Glass Chips */}
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {popular.slice(0, 3).map((tag) => (
                <span
                  key={tag}
                  className="px-2.5 py-1 rounded-xl bg-white/12 hover:bg-white/20 backdrop-blur-md border border-white/20 text-[11px] font-medium text-slate-100 shadow-xs transition-all duration-300 group-hover:translate-y-[-1px]"
                >
                  {tag}
                </span>
              ))}
            </div>

            {/* Social Proof Row: Rating · Count · Stacked Avatars */}
            <div className="flex items-center justify-between pt-3 border-t border-white/15 text-xs text-slate-200">
              <div className="flex items-center gap-2">
                {/* Stacked Avatar Circles */}
                <div className="flex -space-x-2 overflow-hidden">
                  {avatarSeeds.map((av, idx) => (
                    <div
                      key={idx}
                      className={`inline-block h-6 w-6 rounded-full ${av.bg} text-[10px] font-bold text-white flex items-center justify-center ring-2 ring-slate-900 shadow-sm`}
                    >
                      {av.name}
                    </div>
                  ))}
                </div>

                <div className="flex items-center gap-1 font-bold text-amber-300 text-xs">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  <span>{ratingAverage.toFixed(1)}</span>
                </div>

                <span className="text-slate-400 text-[11px]">&bull;</span>
                <span className="text-slate-300 text-[11px] font-medium">
                  {providerCount}+ verified
                </span>
              </div>

              {/* CTA: Arrow slides on hover */}
              <div className="flex items-center gap-1 text-xs font-bold text-white group-hover:text-amber-300 transition-colors">
                <span>Explore</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-1.5" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}

