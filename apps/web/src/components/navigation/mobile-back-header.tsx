'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight, Home } from 'lucide-react';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface MobileBackHeaderProps {
  title: string;
  subtitle?: string;
  fallbackHref?: string;
  breadcrumbs?: BreadcrumbItem[];
  rightAction?: React.ReactNode;
  className?: string;
}

export function MobileBackHeader({
  title,
  subtitle,
  fallbackHref = '/',
  breadcrumbs = [],
  rightAction,
  className = '',
}: MobileBackHeaderProps) {
  const router = useRouter();

  const handleBack = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
    } else {
      router.push(fallbackHref);
    }
  };

  return (
    <div className={`w-full py-2.5 sm:py-3 ${className}`}>
      {/* 1. Mobile Version (< lg): Clean Back Arrow + Page Title */}
      <div className="flex lg:hidden items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={handleBack}
            aria-label="Back to previous page"
            className="touch-target-min min-h-[44px] min-w-[44px] -ml-2 p-2 rounded-2xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <ChevronLeft className="w-5 h-5 stroke-[2.2px]" />
          </button>
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-heading font-extrabold text-slate-900 dark:text-white truncate">
              {title}
            </h1>
            {subtitle && (
              <p className="text-[11px] text-slate-400 font-medium truncate -mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        {rightAction && <div className="shrink-0">{rightAction}</div>}
      </div>

      {/* 2. Desktop Version (>= lg): Full Breadcrumb Trail (Preserved Exactly) */}
      <nav aria-label="Breadcrumbs" className="hidden lg:flex items-center justify-between">
        <ol className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
          <li>
            <Link
              href="/"
              className="flex items-center gap-1 hover:text-brand-600 dark:hover:text-brand-400 transition-colors"
            >
              <Home className="w-3.5 h-3.5" />
              <span>Home</span>
            </Link>
          </li>
          {breadcrumbs.map((crumb, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            return (
              <React.Fragment key={idx}>
                <li>
                  <ChevronRight className="w-3 h-3 text-slate-300 dark:text-slate-600" />
                </li>
                <li>
                  {crumb.href && !isLast ? (
                    <Link
                      href={crumb.href}
                      className="hover:text-brand-600 dark:hover:text-brand-400 transition-colors"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span className="text-slate-800 dark:text-slate-200 font-bold">
                      {crumb.label}
                    </span>
                  )}
                </li>
              </React.Fragment>
            );
          })}
        </ol>

        {rightAction && <div className="shrink-0">{rightAction}</div>}
      </nav>
    </div>
  );
}

