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
    <div className={`flex items-center gap-2 min-[375px]:gap-2.5 select-none ${className}`}>
      {/* Editorial Navy & Amber Calendar-Check Mark */}
      <div
        className={`${iconSizes[size]} rounded-xl bg-[#17243A] dark:bg-[#233B5D] border border-[#233B5D]/80 dark:border-white/15 shadow-sm flex items-center justify-center`}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="w-5 h-5 max-w-[20px] max-h-[20px] text-white shrink-0"
        >
          <rect width="18" height="18" x="3" y="4" rx="3" />
          <path d="M16 2v4" />
          <path d="M8 2v4" />
          <path d="M3 10h18" />
          <path d="m9 16 2 2 4-4" stroke="#E9A23B" strokeWidth="2.6" />
        </svg>
      </div>

      {/* Wordmark */}
      <span className={`font-heading font-extrabold tracking-tight text-[#17243A] dark:text-white ${textSizes[size]}`}>
        Book<span className="text-[#233B5D] dark:text-[#E9A23B]">Wise</span>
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
