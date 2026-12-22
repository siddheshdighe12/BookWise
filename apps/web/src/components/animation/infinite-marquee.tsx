'use client';

import * as React from 'react';
import {
  Zap,
  Wrench,
  GraduationCap,
  Scissors,
  Utensils,
  Sparkles,
  MapPin,
  ShieldCheck,
  Star,
  Pause,
  Play,
} from 'lucide-react';

const MARQUEE_ITEMS = [
  { icon: Zap, label: 'Master Electricians', color: 'text-amber-500' },
  { icon: MapPin, label: 'Bandra West', color: 'text-brand-500' },
  { icon: Wrench, label: 'Certified Plumbers', color: 'text-blue-500' },
  { icon: MapPin, label: 'Andheri West', color: 'text-brand-500' },
  { icon: Utensils, label: 'Daily Homestyle Tiffin', color: 'text-rose-500' },
  { icon: MapPin, label: 'Powai (Hiranandani)', color: 'text-brand-500' },
  { icon: GraduationCap, label: 'CBSE & ICSE Tutors', color: 'text-emerald-500' },
  { icon: MapPin, label: 'Juhu', color: 'text-brand-500' },
  { icon: Scissors, label: 'Boutique Tailors', color: 'text-purple-500' },
  { icon: MapPin, label: 'Dadar & Worli', color: 'text-brand-500' },
  { icon: Sparkles, label: 'Appliance & AC Repair', color: 'text-cyan-500' },
  { icon: ShieldCheck, label: '100% Verified Providers', color: 'text-emerald-500' },
  { icon: Star, label: '4.89★ Real Customer Reviews', color: 'text-amber-500' },
];

export function InfiniteMarquee() {
  const [isPaused, setIsPaused] = React.useState(false);

  return (
    <div
      role="region"
      aria-label="Popular services and localities ticker"
      className="relative w-full overflow-hidden py-3 sm:py-4 border-y border-slate-200/80 dark:border-slate-800/80 bg-slate-100/40 dark:bg-slate-900/30 group"
    >
      {/* Edge Gradient Mask */}
      <div className="absolute left-0 top-0 bottom-0 w-16 sm:w-28 bg-gradient-to-r from-slate-50 dark:from-[#0B0F17] to-transparent z-10 pointer-events-none" />
      <div className="absolute right-0 top-0 bottom-0 w-16 sm:w-28 bg-gradient-to-l from-slate-50 dark:from-[#0B0F17] to-transparent z-10 pointer-events-none" />

      {/* Manual Pause / Play Accessible Button */}
      <div className="absolute right-3 top-1/2 -translate-y-1/2 z-20 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
        <button
          type="button"
          onClick={() => setIsPaused((prev) => !prev)}
          aria-label={isPaused ? 'Resume scrolling ticker' : 'Pause scrolling ticker'}
          aria-pressed={isPaused}
          className="p-1.5 rounded-full bg-white/90 dark:bg-slate-900/90 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 shadow-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          {isPaused ? <Play className="w-3.5 h-3.5 text-brand-600" /> : <Pause className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Marquee Track (Double duplicate for seamless loop) */}
      <div
        className="flex w-max animate-marquee hover:[animation-play-state:paused] focus-within:[animation-play-state:paused] gap-4"
        style={{ animationPlayState: isPaused ? 'paused' : undefined }}
      >
        {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => {
          const Icon = item.icon;
          return (
            <div
              key={idx}
              className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 shadow-sm text-xs font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap shrink-0 hover:border-brand-500/50 transition-colors"
            >
              <Icon className={`w-3.5 h-3.5 ${item.color} shrink-0`} />
              <span>{item.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

