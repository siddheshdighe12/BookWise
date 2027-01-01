'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { Eye, EyeOff, Lock, Mail, ShieldCheck, ArrowRight } from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuthStore } from '@/stores/authStore';
import { ThemeToggle } from '@/components/theme-toggle';
import { CITY_CONFIG } from '@bookwise/shared';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login, error, fieldErrors, clearError, clearFieldError } = useAuthStore();

  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [showPassword, setShowPassword] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [localErrors, setLocalErrors] = React.useState<Record<string, string[]>>({});

  const clearLocalError = (field: string) => {
    setLocalErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();

    const errors: Record<string, string[]> = {};
    if (!email.trim()) {
      errors.email = ['Please enter your email address.'];
    }
    if (!password) {
      errors.password = ['Please enter your password.'];
    }

    if (Object.keys(errors).length > 0) {
      setLocalErrors(errors);
      return;
    }

    setLocalErrors({});
    setIsSubmitting(true);
    try {
      const success = await login({ email: email.trim(), password });
      if (success) {
        const redirectUrl = searchParams.get('redirect');
        if (redirectUrl) {
          router.push(redirectUrl);
          return;
        }

        const loggedInUser = useAuthStore.getState().user;
        if (loggedInUser?.role === 'ADMIN') {
          router.push('/dashboard/admin');
        } else if (loggedInUser?.role === 'PROVIDER') {
          router.push('/dashboard/provider');
        } else {
          router.push('/');
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-[#F8F6F1] dark:bg-[#0E1624]">
      {/* Left Column: Form */}
      <div className="flex flex-col justify-between p-4 sm:p-12 lg:p-16">
        <div className="flex items-center justify-between">
          <Logo />
          <ThemeToggle />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="max-w-md w-full mx-auto my-auto py-6 sm:py-8"
        >
          <div className="mb-6 sm:mb-8">
            <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[#17243A] dark:text-[#F8F6F1] tracking-tight">
              Welcome back
            </h1>
            <p className="mt-2 text-xs sm:text-sm text-[#64748B] dark:text-[#82978A]">
              Sign in to manage your bookings, chat with service providers, or manage your business schedule.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {error && (
              <div className="p-3 rounded-xl bg-[#C94C4C]/10 border border-[#C94C4C]/30 text-xs font-medium text-[#C94C4C]">
                {error}
              </div>
            )}

            <Input
              label="Email Address"
              type="email"
              name="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                clearLocalError('email');
                clearFieldError('email');
                if (error) clearError();
              }}
              error={localErrors.email || fieldErrors.email}
              placeholder="e.g. name@example.com"
              leftIcon={<Mail className="w-4 h-4" />}
            />

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-[#17243A] dark:text-[#F8F6F1]/90">
                  Password
                </label>
                <Link
                  href="/auth/forgot-password"
                  className="text-xs font-semibold text-[#9A5E08] dark:text-[#E9A23B] hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    clearLocalError('password');
                    clearFieldError('password');
                    if (error) clearError();
                  }}
                  error={localErrors.password || fieldErrors.password}
                  placeholder="Enter your password"
                  leftIcon={<Lock className="w-4 h-4" />}
                  rightIcon={
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="min-w-[40px] min-h-[40px] flex items-center justify-center focus:outline-none touch-manipulation text-[#64748B] hover:text-[#17243A] dark:text-[#82978A] dark:hover:text-[#F8F6F1]"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  }
                />
              </div>
            </div>

            <Button
              type="submit"
              variant="amber"
              size="lg"
              className="w-full mt-2 min-h-[48px] touch-manipulation font-bold"
              isLoading={isSubmitting}
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              Sign In to Account
            </Button>
          </form>

          <p className="mt-8 text-center text-sm text-[#64748B] dark:text-[#82978A]">
            Don&apos;t have a BookWise account?{' '}
            <Link
              href="/auth/signup"
              className="font-bold text-[#17243A] dark:text-[#E9A23B] hover:underline"
            >
              Create free account
            </Link>
          </p>
        </motion.div>

        <div className="text-center text-xs text-[#64748B] dark:text-[#82978A]">
          Secure session authentication &bull; Protected by BookWise
        </div>
      </div>

      {/* Right Column: Visual Brand Showcase */}
      <div className="hidden lg:flex flex-col justify-between p-16 bg-gradient-to-br from-[#17243A] via-[#233B5D] to-[#0E1624] text-[#F8F6F1] relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-[#E9A23B]/15 via-transparent to-transparent pointer-events-none" />

        <div className="relative z-10 flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-[#E9A23B]" />
          <span className="text-sm font-semibold tracking-wide text-[#F8F6F1]/90">
            Admin-Reviewed Local Professionals
          </span>
        </div>

        <div className="relative z-10 space-y-6 max-w-lg">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-semibold text-[#E9A23B]">
            <span>Exclusive Appointment Slots</span>
          </div>
          <h2 className="font-heading text-4xl font-bold tracking-tight leading-tight text-white">
            Book local experts with transparent pricing and confirmed IST slots.
          </h2>
          <p className="text-base text-[#F8F6F1]/80 leading-relaxed">
            Every booking reserves an exclusive time slot for you, with upfront INR pricing and genuine reviews from customers with completed visits.
          </p>

          <div className="pt-4 grid grid-cols-3 gap-4 border-t border-white/15">
            <div>
              <div className="font-heading text-2xl font-bold text-white">{CITY_CONFIG.name}</div>
              <div className="text-xs text-[#82978A]">Local Coverage</div>
            </div>
            <div>
              <div className="font-heading text-2xl font-bold text-white">IST</div>
              <div className="text-xs text-[#82978A]">Live Schedules</div>
            </div>
            <div>
              <div className="font-heading text-2xl font-bold text-white">No Overlap</div>
              <div className="text-xs text-[#82978A]">Reserved Slots</div>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-[#82978A]">
          &copy; {new Date().getFullYear()} BookWise Local Services &bull; {CITY_CONFIG.name}, {CITY_CONFIG.state}
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F8F6F1] dark:bg-[#0E1624]">
          <div className="w-10 h-10 border-4 border-[#17243A] dark:border-[#E9A23B] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <LoginForm />
    </React.Suspense>
  );
}
