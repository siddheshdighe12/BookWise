'use client';

import * as React from 'react';
import { motion, HTMLMotionProps } from 'framer-motion';
import { Loader2, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive' | 'glass';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  isLoading?: boolean;
  isSuccess?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  children?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'primary',
      size = 'md',
      isLoading = false,
      isSuccess = false,
      leftIcon,
      rightIcon,
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    const variants = {
      primary:
        'bg-brand-600 hover:bg-brand-700 active:bg-brand-800 text-white shadow-md shadow-brand-500/20 border border-transparent focus-visible:ring-brand-500 hover:shadow-glow-sm transition-all',
      secondary:
        'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700/80 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-800 focus-visible:ring-slate-400',
      outline:
        'bg-transparent hover:bg-slate-100/80 dark:hover:bg-slate-800/70 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 focus-visible:ring-brand-500',
      ghost:
        'bg-transparent hover:bg-slate-100/70 dark:hover:bg-slate-800/70 text-slate-700 dark:text-slate-200 border border-transparent focus-visible:ring-brand-500',
      destructive:
        'bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-500/20 border border-transparent focus-visible:ring-rose-500',
      glass:
        'glass-panel hover:bg-white/90 dark:hover:bg-slate-800/80 text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-white/10 shadow-sm',
    };

    const sizes = {
      sm: 'h-8 px-3 text-xs gap-1.5 rounded-xl font-semibold',
      md: 'h-10 px-4 text-xs sm:text-sm gap-2 rounded-xl font-bold',
      lg: 'h-12 px-6 text-sm sm:text-base gap-2.5 rounded-2xl font-bold',
      icon: 'h-10 w-10 p-0 rounded-xl justify-center',
    };

    return (
      <motion.button
        ref={ref}
        whileHover={{ scale: disabled || isLoading ? 1 : 1.015 }}
        whileTap={{ scale: disabled || isLoading ? 1 : 0.97 }}
        transition={{ duration: 0.15 }}
        disabled={disabled || isLoading}
        className={cn(
          'relative inline-flex items-center justify-center select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950 disabled:opacity-50 disabled:pointer-events-none cursor-pointer',
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      >
        {isLoading && (
          <Loader2 className="w-4 h-4 animate-spin text-current shrink-0" />
        )}
        {isSuccess && (
          <Check className="w-4 h-4 text-emerald-400 shrink-0 stroke-[2.5]" />
        )}
        {!isLoading && !isSuccess && leftIcon && (
          <span className="shrink-0">{leftIcon}</span>
        )}
        <span className={cn('truncate', (isLoading || isSuccess) && 'opacity-90')}>
          {children}
        </span>
        {!isLoading && !isSuccess && rightIcon && (
          <span className="shrink-0">{rightIcon}</span>
        )}
      </motion.button>
    );
  }
);

Button.displayName = 'Button';
