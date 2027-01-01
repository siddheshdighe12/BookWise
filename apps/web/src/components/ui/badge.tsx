import * as React from 'react';
import { cn } from '@/lib/utils';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?:
    | 'default'
    | 'success'
    | 'warning'
    | 'destructive'
    | 'outline'
    | 'brand'
    | 'accent'
    | 'glass'
    | 'navy'
    | 'sage';
  size?: 'sm' | 'md';
  dot?: boolean;
  pulseDot?: boolean;
}

export function Badge({
  className,
  variant = 'default',
  size = 'md',
  dot = false,
  pulseDot = false,
  children,
  ...props
}: BadgeProps) {
  const variants = {
    default:
      'bg-[#F8F6F1] dark:bg-[#17243A] text-[#566173] dark:text-[#A9B4C6] border-[#E6E8EB] dark:border-[#233B5D]',
    brand:
      'bg-[#17243A]/5 dark:bg-[#233B5D]/40 text-[#17243A] dark:text-[#F8F6F1] border-[#E6E8EB] dark:border-[#233B5D]',
    navy:
      'bg-[#17243A] text-white border-[#233B5D]',
    sage:
      'bg-[#EEF2EF] dark:bg-[#82978A]/15 text-[#42554A] dark:text-[#B4C7BC] border-[#D3DDD6] dark:border-[#82978A]/30',
    accent:
      'bg-[#FDF6EA] dark:bg-[#E9A23B]/15 text-[#8A5A10] dark:text-[#E9A23B] border-[#FAE8C8] dark:border-[#E9A23B]/30',
    success:
      'bg-[#ECF6F1] dark:bg-[#25845A]/15 text-[#25845A] dark:text-[#6EE7B7] border-[#C6E6D5] dark:border-[#25845A]/30',
    warning:
      'bg-[#FDF6EA] dark:bg-[#E9A23B]/15 text-[#8A5A10] dark:text-[#FCD34D] border-[#FAE8C8] dark:border-[#E9A23B]/30',
    destructive:
      'bg-[#FDF2F2] dark:bg-[#C94C4C]/15 text-[#C94C4C] dark:text-[#FCA5A5] border-[#F5CECE] dark:border-[#C94C4C]/30',
    outline:
      'bg-transparent text-[#566173] dark:text-[#A9B4C6] border-[#E6E8EB] dark:border-[#233B5D]',
    glass:
      'bg-white/95 dark:bg-[#141F30]/95 text-[#202938] dark:text-[#F8F6F1] border-[#E6E8EB] dark:border-[#233B5D]',
  };

  const sizes = {
    sm: 'px-2.5 py-0.5 text-[11px] font-semibold',
    md: 'px-3 py-1 text-xs font-semibold',
  };

  const dotColors = {
    default: 'bg-[#687385]',
    brand: 'bg-[#233B5D]',
    navy: 'bg-[#E9A23B]',
    sage: 'bg-[#82978A]',
    accent: 'bg-[#E9A23B]',
    success: 'bg-[#25845A]',
    warning: 'bg-[#E9A23B]',
    destructive: 'bg-[#C94C4C]',
    outline: 'bg-[#687385]',
    glass: 'bg-[#233B5D]',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border tracking-wide uppercase select-none transition-colors',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {dot && (
        <span
          className={cn(
            'w-1.5 h-1.5 rounded-full shrink-0',
            dotColors[variant],
            pulseDot && 'animate-ping'
          )}
        />
      )}
      {children}
    </span>
  );
}
