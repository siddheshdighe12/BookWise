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
    | 'glass';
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
      'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
    brand:
      'bg-brand-50 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300 border-brand-200 dark:border-brand-800',
    accent:
      'bg-accent-50 dark:bg-accent-950/60 text-accent-700 dark:text-accent-300 border-accent-200 dark:border-accent-800',
    success:
      'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
    warning:
      'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
    destructive:
      'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800',
    outline:
      'bg-transparent text-slate-600 dark:text-slate-400 border-slate-300 dark:border-slate-700',
    glass:
      'glass-panel text-slate-700 dark:text-slate-200 border-slate-200/80 dark:border-white/10 shadow-xs',
  };

  const sizes = {
    sm: 'px-2 py-0.5 text-[10px] font-bold',
    md: 'px-2.5 py-1 text-xs font-bold',
  };

  const dotColors = {
    default: 'bg-slate-400',
    brand: 'bg-brand-500',
    accent: 'bg-accent-500',
    success: 'bg-emerald-500',
    warning: 'bg-amber-500',
    destructive: 'bg-rose-500',
    outline: 'bg-slate-400',
    glass: 'bg-brand-400',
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
