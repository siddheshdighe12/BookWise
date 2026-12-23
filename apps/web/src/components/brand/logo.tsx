import React from 'react';
import Link from 'next/link';

interface LogoProps {
  className?: string;
  isLink?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function Logo({ className = '', isLink = true, size = 'md' }: LogoProps) {
  const iconSizes = {
    sm: 'w-7 h-7 text-xs',
    md: 'w-9 h-9 text-sm',
    lg: 'w-12 h-12 text-base',
  };

  const textSizes = {
    sm: 'text-base min-[375px]:text-lg',
    md: 'text-xl',
    lg: 'text-2xl',
  };

  const content = (
    <div className={`flex items-center gap-1.5 min-[375px]:gap-2.5 select-none ${className}`}>
      {/* Calendar-check SVG Badge Icon */}
      <div
        className={`${iconSizes[size]} rounded-xl bg-gradient-to-tr from-brand-600 via-indigo-600 to-accent-500 p-[1.5px] shadow-md shadow-brand-500/20 flex items-center justify-center`}
      >
        <div className="w-full h-full bg-slate-900 rounded-[10px] flex items-center justify-center text-white">
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="w-5 h-5 max-w-[20px] max-h-[20px] text-brand-400 shrink-0"
          >
            <rect width="18" height="18" x="3" y="4" rx="3" />
            <path d="M16 2v4" />
            <path d="M8 2v4" />
            <path d="M3 10h18" />
            <path d="m9 16 2 2 4-4" stroke="#F59E0B" strokeWidth="2.6" />
          </svg>
        </div>
      </div>

      {/* Wordmark */}
      <span className={`font-heading font-bold tracking-tight text-slate-900 dark:text-white ${textSizes[size]}`}>
        Book<span className="text-brand-600 dark:text-brand-400">wise</span>
      </span>
    </div>
  );

  if (isLink) {
    return (
      <Link href="/" className="inline-block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded-xl">
        {content}
      </Link>
    );
  }

  return content;
}
