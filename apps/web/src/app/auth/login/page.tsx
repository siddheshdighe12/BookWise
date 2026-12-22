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

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login, isLoading, error, fieldErrors, clearError, clearFieldError } = useAuthStore();

  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [showPassword, setShowPassword] = React.useState(false);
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
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-slate-50 dark:bg-slate-950">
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
            <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Welcome back
            </h1>
            <p className="mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              Sign in to manage your bookings, chat with service providers, or view your earnings.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {error && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 text-xs font-medium text-rose-600 dark:text-rose-400">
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
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Password
                </label>
                <Link
                  href="/auth/forgot-password"
                  className="text-xs font-medium text-brand-600 dark:text-brand-400 hover:underline"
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
                      className="min-w-[40px] min-h-[40px] flex items-center justify-center focus:outline-none touch-manipulation"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4 text-slate-400" />}
                    </button>
                  }
                />
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="w-full mt-2 min-h-[48px] touch-manipulation font-bold"
              isLoading={isLoading}
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              Sign In to Account
            </Button>
          </form>

          <p className="mt-8 text-center text-sm text-slate-600 dark:text-slate-400">
            Don&apos;t have a Bookwise account?{' '}
            <Link
              href="/auth/signup"
              className="font-bold text-brand-600 dark:text-brand-400 hover:underline"
            >
              Create free account
            </Link>
          </p>
        </motion.div>

        <div className="text-center text-xs text-slate-400">
          Secure 256-bit SSL encrypted connection &bull; Protected by Bookwise Guard
        </div>
      </div>

      {/* Right Column: Visual Brand Showcase */}
      <div className="hidden lg:flex flex-col justify-between p-16 bg-gradient-to-br from-brand-900 via-indigo-950 to-slate-950 text-white relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-brand-500/20 via-transparent to-transparent pointer-events-none" />

        <div className="relative z-10 flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-accent-400" />
          <span className="text-sm font-semibold tracking-wide text-brand-200">
            India&apos;s Verified Local Services Network
          </span>
        </div>

        <div className="relative z-10 space-y-6 max-w-lg">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md text-xs font-semibold text-accent-300">
            <span>⚡ Zero Overlapping Bookings Guaranteed</span>
          </div>
          <h2 className="font-heading text-4xl font-extrabold tracking-tight leading-tight">
            Book local experts who actually arrive on time.
          </h2>
          <p className="text-base text-brand-100/80 leading-relaxed">
            Every booking is backed by real-time slot conflict locking, instant UPI refund
            protection, and verified reviews from real customers in your neighborhood.
          </p>

          <div className="pt-4 grid grid-cols-3 gap-4 border-t border-white/10">
            <div>
              <div className="font-heading text-2xl font-bold text-white">40+</div>
              <div className="text-xs text-brand-300">Active Providers</div>
            </div>
            <div>
              <div className="font-heading text-2xl font-bold text-white">8</div>
              <div className="text-xs text-brand-300">Service Categories</div>
            </div>
            <div>
              <div className="font-heading text-2xl font-bold text-white">100%</div>
              <div className="text-xs text-brand-300">Double-Booking Free</div>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-brand-400/80">
          &copy; {new Date().getFullYear()} Bookwise Technologies India Pvt Ltd.
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
          <div className="w-10 h-10 border-4 border-brand-500 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <LoginForm />
    </React.Suspense>
  );
}
