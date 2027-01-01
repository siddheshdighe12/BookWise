'use client';

import * as React from 'react';
import { motion, HTMLMotionProps } from 'framer-motion';
import { Loader2, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive' | 'glass' | 'amber' | 'navy';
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
        'bg-[#17243A] hover:bg-[#233B5D] active:bg-[#111B2B] text-white shadow-sm border border-transparent focus-visible:ring-[#233B5D] transition-all',
      navy:
        'bg-[#17243A] hover:bg-[#233B5D] active:bg-[#111B2B] text-white shadow-sm border border-transparent focus-visible:ring-[#233B5D] transition-all',
      amber:
        'bg-[#E9A23B] hover:bg-[#D99129] active:bg-[#C6811E] text-[#17243A] shadow-sm border border-transparent focus-visible:ring-[#17243A] font-bold transition-all',
      secondary:
        'bg-[#F8F6F1] hover:bg-[#EFECE3] dark:bg-[#17243A] dark:hover:bg-[#233B5D] text-[#202938] dark:text-[#F8F6F1] border border-[#E6E8EB] dark:border-[#233B5D] focus-visible:ring-[#687385]',
      outline:
        'bg-transparent hover:bg-[#F8F6F1] dark:hover:bg-[#17243A] text-[#202938] dark:text-[#F8F6F1] border border-[#E6E8EB] dark:border-[#233B5D] focus-visible:ring-[#233B5D]',
      ghost:
        'bg-transparent hover:bg-[#EFECE3]/70 dark:hover:bg-[#17243A] text-[#202938] dark:text-[#F8F6F1] border border-transparent focus-visible:ring-[#233B5D]',
      destructive:
        'bg-[#C94C4C] hover:bg-[#B23E3E] text-white shadow-sm border border-transparent focus-visible:ring-[#C94C4C]',
      glass:
        'bg-white/95 dark:bg-[#141F30]/95 hover:bg-white dark:hover:bg-[#17243A] text-[#202938] dark:text-[#F8F6F1] border border-[#E6E8EB] dark:border-[#233B5D] shadow-sm',
    };

    const sizes = {
      sm: 'h-9 px-3.5 text-xs gap-1.5 rounded-xl font-semibold',
      md: 'h-10 px-4 text-xs sm:text-sm gap-2 rounded-xl font-semibold',
      lg: 'h-12 px-6 text-sm sm:text-base gap-2.5 rounded-xl font-bold',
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
