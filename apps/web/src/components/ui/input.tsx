'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface InputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'prefix'> {
  label?: string;
  error?: string | string[];
  helperText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  prefix?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      className,
      type = 'text',
      label,
      error,
      helperText,
      leftIcon,
      rightIcon,
      prefix,
      id,
      ...props
    },
    ref
  ) => {
    const generatedId = React.useId();
    const inputId = id || generatedId;

    const hasError = Boolean(error && (Array.isArray(error) ? error.length > 0 : true));
    const errorMessages = Array.isArray(error)
      ? error.filter(Boolean)
      : error
      ? [error]
      : [];

    return (
      <div className="w-full space-y-1.5 text-left">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300"
          >
            {label}
          </label>
        )}
        <div className="relative flex items-stretch">
          {prefix && (
            <div
              className={cn(
                'flex items-center px-3.5 rounded-l-2xl border border-r-0 text-slate-700 dark:text-slate-300 text-sm font-semibold select-none shrink-0 transition-all',
                hasError
                  ? 'border-rose-500 bg-rose-50/50 dark:bg-rose-950/20 text-rose-700 dark:text-rose-300'
                  : 'border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-slate-800'
              )}
            >
              {prefix}
            </div>
          )}
          <div className="relative flex-1 flex items-center">
            {leftIcon && (
              <div className="absolute left-3.5 flex items-center pointer-events-none text-slate-400 dark:text-slate-500">
                {leftIcon}
              </div>
            )}
            <input
              id={inputId}
              type={type}
              ref={ref}
              className={cn(
                'w-full h-11 px-3.5 rounded-2xl text-base sm:text-sm transition-all bg-white dark:bg-slate-900 border text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/80 dark:focus-visible:ring-brand-400/80 focus-visible:border-brand-500 disabled:opacity-50 disabled:cursor-not-allowed shadow-xs touch-manipulation',
                prefix && 'rounded-l-none',
                leftIcon && 'pl-10',
                rightIcon && 'pr-10',
                hasError
                  ? 'border-rose-500 focus-visible:ring-rose-500/80'
                  : 'border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20',
                className
              )}
              {...props}
            />
            {rightIcon && (
              <div className="absolute right-3.5 flex items-center text-slate-400 dark:text-slate-500">
                {rightIcon}
              </div>
            )}
          </div>
        </div>
        {hasError && errorMessages.length > 0 ? (
          <div className="space-y-1 mt-1">
            {errorMessages.map((msg, i) => (
              <p key={i} className="text-xs font-semibold text-rose-500 flex items-center gap-1">
                <span>&bull;</span>
                {msg}
              </p>
            ))}
          </div>
        ) : helperText ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{helperText}</p>
        ) : null}
      </div>
    );
  }
);

Input.displayName = 'Input';
