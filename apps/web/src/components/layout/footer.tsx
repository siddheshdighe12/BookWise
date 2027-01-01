'use client';

import * as React from 'react';
import Link from 'next/link';
import { MapPin, Mail, ShieldCheck } from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { CITY_CONFIG } from '@bookwise/shared';

export function Footer() {
  return (
    <footer className="bg-[#17243A] text-[#CBD5E1] border-t border-[#233B5D]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8 lg:gap-12">
          {/* Brand Info */}
          <div className="lg:col-span-2 space-y-4">
            <div className="inline-flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#233B5D] border border-white/15 flex items-center justify-center">
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="w-5 h-5 text-white shrink-0"
                >
                  <rect width="18" height="18" x="3" y="4" rx="3" />
                  <path d="M16 2v4" />
                  <path d="M8 2v4" />
                  <path d="M3 10h18" />
                  <path d="m9 16 2 2 4-4" stroke="#E9A23B" strokeWidth="2.6" />
                </svg>
              </div>
              <span className="font-heading font-extrabold text-xl tracking-tight text-white">
                Book<span className="text-[#E9A23B]">Wise</span>
              </span>
            </div>
            <p className="text-sm text-[#A9B4C6] leading-relaxed max-w-sm">
              Trusted neighbourhood services marketplace across {CITY_CONFIG.name}. Admin-reviewed providers, reserved time slots, and transparent upfront pricing in {CITY_CONFIG.currencySymbol}.
            </p>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#233B5D]/80 border border-white/10 text-xs font-medium text-white">
              <ShieldCheck className="w-4 h-4 text-[#E9A23B] shrink-0" />
              <span>Admin-Reviewed Local Professionals</span>
            </div>
            <div className="pt-2 text-xs space-y-2 text-[#A9B4C6]">
              <div className="flex items-start gap-2">
                <MapPin className="w-3.5 h-3.5 text-[#E9A23B] shrink-0 mt-0.5" />
                <span>{CITY_CONFIG.supportAddress}</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-[#82978A] shrink-0" />
                <span>{CITY_CONFIG.supportEmail}</span>
              </div>
            </div>
          </div>

          {/* Quick Links */}
          <div className="space-y-3">
            <h4 className="font-heading font-bold text-xs uppercase tracking-wider text-white">
              Explore
            </h4>
            <ul className="space-y-2.5 text-sm text-[#A9B4C6]">
              <li>
                <Link href="/providers" className="hover:text-[#E9A23B] transition-colors">
                  Find Providers
                </Link>
              </li>
              <li>
                <Link href="/bookings" className="hover:text-[#E9A23B] transition-colors">
                  My Bookings
                </Link>
              </li>
              <li>
                <Link href="/messages" className="hover:text-[#E9A23B] transition-colors">
                  Messages
                </Link>
              </li>
              <li>
                <Link href="/auth/signup?role=PROVIDER" className="hover:text-[#E9A23B] transition-colors">
                  Become a Provider
                </Link>
              </li>
            </ul>
          </div>

          {/* Popular Categories */}
          <div className="space-y-3">
            <h4 className="font-heading font-bold text-xs uppercase tracking-wider text-white">
              Services
            </h4>
            <ul className="space-y-2.5 text-sm text-[#A9B4C6]">
              <li>
                <Link href="/providers?category=electricians" className="hover:text-[#E9A23B] transition-colors">
                  Electricians
                </Link>
              </li>
              <li>
                <Link href="/providers?category=plumbers" className="hover:text-[#E9A23B] transition-colors">
                  Plumbers
                </Link>
              </li>
              <li>
                <Link href="/providers?category=home-tutors" className="hover:text-[#E9A23B] transition-colors">
                  Home Tutors
                </Link>
              </li>
              <li>
                <Link href="/providers?category=tailors" className="hover:text-[#E9A23B] transition-colors">
                  Tailors & Alterations
                </Link>
              </li>
              <li>
                <Link href="/providers?category=tiffin-services" className="hover:text-[#E9A23B] transition-colors">
                  Tiffin & Home Meals
                </Link>
              </li>
              <li>
                <Link href="/providers?category=appliance-repair" className="hover:text-[#E9A23B] transition-colors">
                  Appliance & AC Repair
                </Link>
              </li>
            </ul>
          </div>

          {/* Supported Service Areas from CITY_CONFIG */}
          <div className="space-y-3">
            <h4 className="font-heading font-bold text-xs uppercase tracking-wider text-white">
              {CITY_CONFIG.name} Service Areas
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {CITY_CONFIG.areas.slice(0, 10).map((loc) => (
                <Link
                  key={loc.slug}
                  href={`/providers?locality=${encodeURIComponent(loc.name)}`}
                  className="px-2.5 py-1 rounded-lg bg-[#233B5D]/70 hover:bg-[#E9A23B] hover:text-[#17243A] text-xs font-medium text-[#E2E8F0] border border-white/10 transition-colors"
                >
                  {loc.name}
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-12 pt-8 border-t border-[#233B5D] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#A9B4C6]">
          <p>
            &copy; {new Date().getFullYear()} BookWise Technologies India Pvt. Ltd. All rights reserved.
          </p>
          <div className="flex items-center gap-3">
            <span>{CITY_CONFIG.name}, {CITY_CONFIG.state}</span>
            <span>&bull;</span>
            <span>{CITY_CONFIG.currency} ({CITY_CONFIG.currencySymbol})</span>
            <span>&bull;</span>
            <span>IST (Asia/Kolkata)</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
