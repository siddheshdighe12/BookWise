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
            className="block text-xs font-bold uppercase tracking-wider text-[#17243A] dark:text-[#F8F6F1]/90"
          >
            {label}
          </label>
        )}
        <div className="relative flex items-stretch">
          {prefix && (
            <div
              className={cn(
                'flex items-center px-3.5 rounded-l-2xl border border-r-0 text-[#17243A] dark:text-[#F8F6F1] text-sm font-semibold select-none shrink-0 transition-all',
                hasError
                  ? 'border-[#C94C4C] bg-[#C94C4C]/10 text-[#C94C4C]'
                  : 'border-[#E6E8EB] dark:border-[#1E2B40] bg-[#F8F6F1] dark:bg-[#0E1624]'
              )}
            >
              {prefix}
            </div>
          )}
          <div className="relative flex-1 flex items-center">
            {leftIcon && (
              <div className="absolute left-3.5 flex items-center pointer-events-none text-[#64748B] dark:text-[#82978A]">
                {leftIcon}
              </div>
            )}
            <input
              id={inputId}
              type={type}
              ref={ref}
              className={cn(
                'w-full h-11 px-3.5 rounded-2xl text-base sm:text-sm transition-all bg-white dark:bg-[#0E1624] border text-[#17243A] dark:text-[#F8F6F1] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E9A23B] focus-visible:border-[#17243A] dark:focus-visible:border-[#E9A23B] disabled:opacity-50 disabled:cursor-not-allowed shadow-xs touch-manipulation',
                prefix && 'rounded-l-none',
                leftIcon && 'pl-10',
                rightIcon && 'pr-10',
                hasError
                  ? 'border-[#C94C4C] focus-visible:ring-[#C94C4C]'
                  : 'border-[#E6E8EB] dark:border-[#1E2B40] hover:border-[#CBD5E1] dark:hover:border-[#334155]',
                className
              )}
              {...props}
            />
            {rightIcon && (
              <div className="absolute right-3.5 flex items-center text-[#64748B] dark:text-[#82978A]">
                {rightIcon}
              </div>
            )}
          </div>
        </div>
        {hasError && errorMessages.length > 0 ? (
          <div className="space-y-1 mt-1">
            {errorMessages.map((msg, i) => (
              <p key={i} className="text-xs font-semibold text-[#C94C4C] flex items-center gap-1">
                <span>&bull;</span>
                {msg}
              </p>
            ))}
          </div>
        ) : helperText ? (
          <p className="text-xs text-[#64748B] dark:text-[#82978A] mt-1">{helperText}</p>
        ) : null}
      </div>
    );
  }
);

Input.displayName = 'Input';
