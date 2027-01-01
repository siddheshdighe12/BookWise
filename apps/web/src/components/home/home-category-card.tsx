'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  Zap,
  Wrench,
  GraduationCap,
  Scissors,
  Utensils,
  Sparkles,
  Hammer,
  SprayCan,
} from 'lucide-react';

export interface HomeCategoryCardProps {
  id: string;
  slug: string;
  name: string;
  description: string;
  isPopular?: boolean;
  priority?: boolean;
}

const CATEGORY_PHOTO_BY_SLUG: Record<string, string> = {
  electricians: '/categories/electricians.jpg',
  plumbers: '/categories/plumbers.jpg',
  'home-tutors': '/categories/home-tutors.jpg',
  tailors: '/categories/tailors.jpg',
  'tiffin-services': '/categories/tiffin-services.jpg',
  'appliance-repair': '/categories/appliance-repair.jpg',
  cleaners: '/categories/cleaners.jpg',
  'cleaning-pest-control': '/categories/cleaners.jpg',
  carpenters: '/categories/carpenters.jpg',
};

function getCategoryIcon(slug: string) {
  switch (slug) {
    case 'electricians':
      return Zap;
    case 'plumbers':
      return Wrench;
    case 'home-tutors':
      return GraduationCap;
    case 'tailors':
      return Scissors;
    case 'tiffin-services':
      return Utensils;
    case 'carpenters':
      return Hammer;
    case 'cleaners':
    case 'cleaning-pest-control':
      return SprayCan;
    default:
      return Sparkles;
  }
}

export function HomeCategoryCard({
  slug,
  name,
  description,
  isPopular,
  priority = false,
}: HomeCategoryCardProps) {
  const [imgError, setImgError] = useState(false);
  const photoPath = CATEGORY_PHOTO_BY_SLUG[slug];
  const Icon = getCategoryIcon(slug);

  return (
    <Link
      href={`/providers?category=${encodeURIComponent(slug)}`}
      aria-label={`Browse ${name} providers`}
      className="group flex flex-col h-full rounded-2xl bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#233B5D] overflow-hidden shadow-elevation-1 hover:shadow-elevation-2 hover:border-[#233B5D]/40 dark:hover:border-[#E9A23B]/50 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#233B5D]"
    >
      {/* Editorial Top Photograph */}
      <div className="relative h-44 sm:h-48 w-full bg-[#17243A] overflow-hidden shrink-0">
        {photoPath && !imgError ? (
          <Image
            src={photoPath}
            alt={`${name} local home service`}
            fill
            priority={priority}
            sizes="(max-width: 640px) 85vw, (max-width: 1024px) 50vw, 33vw"
            onError={() => setImgError(true)}
            className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          />
        ) : (
          <div className="absolute inset-0 bg-[#17243A] flex items-center justify-center">
            <Icon className="w-12 h-12 text-[#E9A23B]/80" />
          </div>
        )}

        {/* Subtle bottom edge anchor */}
        <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-[#17243A]/45 to-transparent pointer-events-none" />

        {/* Clean Corner Icon + Optional Popular Flag */}
        <div className="absolute top-3 left-3 flex items-center gap-2">
          <span className="w-9 h-9 rounded-xl bg-white/95 dark:bg-[#17243A]/95 text-[#17243A] dark:text-[#E9A23B] border border-[#E6E8EB] dark:border-white/15 flex items-center justify-center shadow-sm">
            <Icon className="w-4 h-4" />
          </span>
          {isPopular && (
            <span className="px-2.5 py-1 rounded-lg bg-[#17243A]/90 text-white text-[11px] font-semibold tracking-wide border border-white/15">
              Popular
            </span>
          )}
        </div>
      </div>

      {/* Clean White Content Area */}
      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-1.5">
          <h3 className="font-heading font-bold text-lg sm:text-xl text-[#17243A] dark:text-white group-hover:text-[#233B5D] dark:group-hover:text-[#E9A23B] transition-colors">
            {name}
          </h3>
          <p className="text-sm text-[#566173] dark:text-[#A9B4C6] line-clamp-2 leading-relaxed">
            {description}
          </p>
        </div>

        <div className="pt-3 border-t border-[#E6E8EB] dark:border-[#233B5D] flex items-center justify-between text-xs font-semibold text-[#17243A] dark:text-[#F8F6F1]">
          <span>Explore {name}</span>
          <ArrowRight className="w-4 h-4 text-[#233B5D] dark:text-[#E9A23B] transition-transform duration-200 group-hover:translate-x-1" />
        </div>
      </div>
    </Link>
  );
}
