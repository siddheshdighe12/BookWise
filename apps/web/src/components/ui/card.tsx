'use client';

import * as React from 'react';
import { motion, HTMLMotionProps } from 'framer-motion';
import { cn } from '@/lib/utils';

export interface CardProps extends HTMLMotionProps<'div'> {
  hoverable?: boolean;
  glass?: boolean;
  glow?: boolean;
  elevation?: 'none' | 'sm' | 'md' | 'lg';
}

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  (
    {
      className,
      hoverable = false,
      glass = false,
      glow = false,
      elevation = 'sm',
      children,
      ...props
    },
    ref
  ) => {
    const elevations = {
      none: 'shadow-none',
      sm: 'shadow-elevation-1',
      md: 'shadow-elevation-2',
      lg: 'shadow-elevation-3',
    };

    return (
      <motion.div
        ref={ref}
        whileHover={
          hoverable
            ? {
                y: -4,
                transition: { duration: 0.2, ease: 'easeOut' },
              }
            : undefined
        }
        className={cn(
          'rounded-3xl border transition-all duration-200',
          glass
            ? 'glass-card border-slate-200/80 dark:border-white/10'
            : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-white/10',
          elevations[elevation],
          hoverable &&
            'hover:shadow-elevation-2 hover:border-brand-200 dark:hover:border-brand-800/80 cursor-pointer',
          glow && 'hover:shadow-glow-brand',
          className
        )}
        {...props}
      >
        {children}
      </motion.div>
    );
  }
);

Card.displayName = 'Card';
