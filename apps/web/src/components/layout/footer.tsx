'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  MapPin,
  Mail,
} from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { Badge } from '@/components/ui/badge';
import { MUMBAI_AREAS } from '@bookwise/shared';

export function Footer() {
  return (
    <footer className="border-t border-slate-200/80 dark:border-slate-800/80 bg-white/70 dark:bg-slate-950/70 backdrop-blur-md transition-colors text-slate-600 dark:text-slate-400">
      {/* Main Footer Links */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8 lg:gap-10">
          {/* Brand Info */}
          <div className="lg:col-span-2 space-y-4">
            <Logo size="md" />
            <p className="text-xs leading-relaxed max-w-sm">
              Mumbai&apos;s trusted local services marketplace. Connecting households, students,
              and professionals with verified electricians, plumbers, tutors, tailors, tiffin, and home care experts.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Badge variant="brand" size="sm">
                Mumbai
              </Badge>
              <Badge variant="success" size="sm">
                Verified Providers
              </Badge>
              <Badge variant="default" size="sm">
                Upfront Pricing
              </Badge>
            </div>
            <div className="pt-2 text-xs space-y-1 text-slate-500">
              <div className="flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5 text-accent-500" />
                <span>Bandra Kurla Complex, Bandra East, Mumbai, Maharashtra 400051</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-slate-400" />
                <span>support@bookwise.in</span>
              </div>
            </div>
          </div>

          {/* Quick Links */}
          <div className="space-y-3">
            <h4 className="font-heading font-bold text-xs uppercase tracking-wider text-slate-900 dark:text-white">
              Explore
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/providers" className="hover:text-brand-600 transition-colors">
                  Find Providers
                </Link>
              </li>
              <li>
                <Link href="/bookings" className="hover:text-brand-600 transition-colors">
                  My Bookings
                </Link>
              </li>
              <li>
                <Link href="/messages" className="hover:text-brand-600 transition-colors">
                  Messages
                </Link>
              </li>
              <li>
                <Link href="/auth/signup?role=PROVIDER" className="hover:text-brand-600 transition-colors">
                  Become a Provider
                </Link>
              </li>
            </ul>
          </div>

          {/* Popular Categories */}
          <div className="space-y-3">
            <h4 className="font-heading font-bold text-xs uppercase tracking-wider text-slate-900 dark:text-white">
              Categories
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/providers?category=electricians" className="hover:text-brand-600 transition-colors">
                  Electricians
                </Link>
              </li>
              <li>
                <Link href="/providers?category=plumbers" className="hover:text-brand-600 transition-colors">
                  Plumbers
                </Link>
              </li>
              <li>
                <Link href="/providers?category=home-tutors" className="hover:text-brand-600 transition-colors">
                  Home Tutors
                </Link>
              </li>
              <li>
                <Link href="/providers?category=tailors" className="hover:text-brand-600 transition-colors">
                  Tailors & Alterations
                </Link>
              </li>
              <li>
                <Link href="/providers?category=tiffin-services" className="hover:text-brand-600 transition-colors">
                  Tiffin & Home Meals
                </Link>
              </li>
              <li>
                <Link href="/providers?category=appliance-repair" className="hover:text-brand-600 transition-colors">
                  Appliance & AC Repair
                </Link>
              </li>
            </ul>
          </div>

          {/* Mumbai Coverage Localities */}
          <div className="space-y-3">
            <h4 className="font-heading font-bold text-xs uppercase tracking-wider text-slate-900 dark:text-white">
              Mumbai Service Areas
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {MUMBAI_AREAS.slice(0, 10).map((loc) => (
                <Link
                  key={loc.name}
                  href={`/providers?locality=${encodeURIComponent(loc.name)}`}
                  className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-900 hover:bg-brand-50 hover:text-brand-600 dark:hover:bg-brand-950/60 text-[11px] font-medium border border-slate-200 dark:border-slate-800 transition-colors"
                >
                  {loc.name}
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-12 pt-8 border-t border-slate-200/60 dark:border-slate-800/60 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <p>
            &copy; {new Date().getFullYear()} Bookwise Technologies India Pvt. Ltd. All rights reserved.
          </p>
          <div className="flex items-center gap-4 text-[11px]">
            <span className="text-slate-400">GSTIN: 27AABCB1234F1Z8</span>
            <span>•</span>
            <span className="text-slate-400">Mumbai, Maharashtra</span>
            <span>•</span>
            <span className="text-slate-400">Currency: INR (₹)</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
