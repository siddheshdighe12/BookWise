
'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  User,
  Briefcase,
  Mail,
  Lock,
  Phone,
  ArrowRight,
  ShieldCheck,
  Check,
  Eye,
  EyeOff,
} from 'lucide-react';

import { Logo } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuthStore } from '@/stores/authStore';
import { ThemeToggle } from '@/components/theme-toggle';
import { UserRole } from '@bookwise/shared';
import { cn } from '@/lib/utils';

export default function SignupPage() {
  const router = useRouter();

  const {
    signup,
    isSignupLoading,
    error,
    fieldErrors,
    clearError,
    clearFieldError,
  } = useAuthStore();

  const [role, setRole] = React.useState<UserRole>(UserRole.CUSTOMER);
  const [name, setName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [showPassword, setShowPassword] = React.useState(false);
  const [localErrors, setLocalErrors] = React.useState<Record<string, string[]>>({});

  // Helper to format Indian mobile number (strips +91, 91 prefix, leading 0, spaces, and non-digits)
  const formatPhoneInput = (val: string) => {
    let clean = val.replace(/\s+|-|\(|\)/g, '');
    if (clean.startsWith('+91')) {
      clean = clean.slice(3);
    } else if (clean.startsWith('91') && clean.length > 10) {
      clean = clean.slice(2);
    } else if (clean.startsWith('0') && clean.length > 10) {
      clean = clean.slice(1);
    }
    return clean.replace(/\D/g, '').slice(0, 10);
  };

  const clearLocalError = (field: string) => {
    setLocalErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  // Password criteria live evaluation based on backend SignupSchema
  const passwordCriteria = [
    {
      label: 'At least 8 characters',
      met: password.length >= 8,
      message: 'Password must contain at least 8 characters.',
    },
    {
      label: 'One uppercase letter (A–Z)',
      met: /[A-Z]/.test(password),
      message: 'Password must contain at least one uppercase letter (A–Z).',
    },
    {
      label: 'One lowercase letter (a–z)',
      met: /[a-z]/.test(password),
      message: 'Password must contain at least one lowercase letter (a–z).',
    },
    {
      label: 'One number (0–9)',
      met: /[0-9]/.test(password),
      message: 'Password must contain at least one number (0–9).',
    },
  ];

  const validateForm = () => {
    const errors: Record<string, string[]> = {};

    // 1. Name validation
    const trimmedName = name.trim();
    if (!trimmedName) {
      errors.name = ['Full name is required.'];
    } else if (trimmedName.length < 2) {
      errors.name = ['Name must be at least 2 characters.'];
    }

    // 2. Email validation
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      errors.email = ['Email address is required.'];
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errors.email = ['Please enter a valid email address.'];
    }

    // 3. Phone validation (optional field, but if entered must be 10 digits starting 6-9)
    if (phone.trim()) {
      if (!/^[6-9]\d{9}$/.test(phone.trim())) {
        errors.phone = ['Please enter a valid 10-digit Indian mobile number.'];
      }
    }

    // 4. Password validation
    const missingPasswordRules = passwordCriteria
      .filter((c) => !c.met)
      .map((c) => c.message);

    if (missingPasswordRules.length > 0) {
      errors.password = missingPasswordRules;
    }

    return errors;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (isSignupLoading) return;

    clearError();
    const errors = validateForm();

    if (Object.keys(errors).length > 0) {
      setLocalErrors(errors);
      return;
    }

    setLocalErrors({});

    const formattedPhone = phone.trim() ? `+91${phone.trim()}` : undefined;

    const success = await signup({
      name: name.trim(),
      email: email.trim(),
      phone: formattedPhone,
      password,
      role,
    });

    if (success) {
      if (role === UserRole.PROVIDER) {
        router.push('/provider/onboarding');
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
          <div className="mb-6">
            <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Create an account
            </h1>

            <p className="mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              Join Bookwise today to book verified local services or offer your expert skills.
            </p>
          </div>

          {/* Role Selector Tabs */}
          <div className="mb-6">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-2">
              Select your role
            </label>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setRole(UserRole.CUSTOMER)}
                className={`flex items-center gap-2.5 p-3 rounded-2xl border text-left transition-all min-h-[50px] touch-manipulation ${
                  role === UserRole.CUSTOMER
                    ? 'border-brand-600 bg-brand-50/60 dark:bg-brand-950/40 text-brand-700 dark:text-brand-300 ring-2 ring-brand-500/20'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                    role === UserRole.CUSTOMER
                      ? 'bg-brand-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <User className="w-4 h-4" />
                </div>

                <div>
                  <div className="text-xs font-bold leading-tight">Customer</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Book services
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setRole(UserRole.PROVIDER)}
                className={`flex items-center gap-2.5 p-3 rounded-2xl border text-left transition-all min-h-[50px] touch-manipulation ${
                  role === UserRole.PROVIDER
                    ? 'border-brand-600 bg-brand-50/60 dark:bg-brand-950/40 text-brand-700 dark:text-brand-300 ring-2 ring-brand-500/20'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                    role === UserRole.PROVIDER
                      ? 'bg-brand-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Briefcase className="w-4 h-4" />
                </div>

                <div>
                  <div className="text-xs font-bold leading-tight">Provider</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Earn & accept gigs
                  </div>
                </div>
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
            {error && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 text-xs font-medium text-rose-600 dark:text-rose-400">
                {error}
              </div>
            )}

            <Input
              label="Full Name"
              type="text"
              required
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                clearLocalError('name');
                clearFieldError('name');
              }}
              error={localErrors.name || fieldErrors.name}
              placeholder="e.g. Priya Sharma"
              leftIcon={<User className="w-4 h-4" />}
            />

            <Input
              label="Email Address"
              type="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                clearLocalError('email');
                clearFieldError('email');
              }}
              error={localErrors.email || fieldErrors.email}
              placeholder="priya@example.in"
              leftIcon={<Mail className="w-4 h-4" />}
            />

            <Input
              label="Mobile Number (India +91)"
              type="tel"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={10}
              prefix="🇮🇳 +91"
              value={phone}
              onChange={(e) => {
                const formatted = formatPhoneInput(e.target.value);
                setPhone(formatted);
                clearLocalError('phone');
                clearFieldError('phone');
              }}
              error={localErrors.phone || fieldErrors.phone}
              placeholder="9876543210"
              leftIcon={<Phone className="w-4 h-4" />}
              helperText="10-digit Indian mobile number for booking confirmations"
            />

            <div className="space-y-2">
              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  clearLocalError('password');
                  clearFieldError('password');
                }}
                error={localErrors.password || fieldErrors.password}
                placeholder="Create a strong password"
                leftIcon={<Lock className="w-4 h-4" />}
                rightIcon={
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center focus:outline-none touch-manipulation"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300" />
                    ) : (
                      <Eye className="w-4 h-4 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300" />
                    )}
                  </button>
                }
              />

              {/* Password Requirements Checklist */}
              <div className="p-3 rounded-2xl bg-slate-100/70 dark:bg-slate-900/60 border border-slate-200/60 dark:border-slate-800/60 space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  Password requirements:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {passwordCriteria.map((c, i) => (
                    <div
                      key={i}
                      className={cn(
                        'flex items-center gap-1.5 text-xs transition-colors',
                        c.met
                          ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                          : 'text-slate-500 dark:text-slate-400'
                      )}
                    >
                      {c.met ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 stroke-[3]" />
                      ) : (
                        <span className="w-3.5 h-3.5 flex items-center justify-center text-slate-400 shrink-0 text-sm leading-none">
                          &bull;
                        </span>
                      )}
                      <span>{c.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="w-full mt-3 min-h-[48px] touch-manipulation font-bold"
              isLoading={isSignupLoading}
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              {role === UserRole.PROVIDER
                ? 'Continue to Provider Setup'
                : 'Create Customer Account'}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
            Already have an account?{' '}
            <Link
              href="/auth/login"
              className="font-bold text-brand-600 dark:text-brand-400 hover:underline"
            >
              Sign in
            </Link>
          </p>
        </motion.div>

        <div className="text-center text-xs text-slate-400">
          By signing up, you agree to Bookwise Terms of Service & Privacy Policy.
        </div>
      </div>

      {/* Right Column: Visual Benefits */}
      <div className="hidden lg:flex flex-col justify-between p-16 bg-gradient-to-br from-brand-900 via-indigo-950 to-slate-950 text-white relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_bottom_left,_var(--tw-gradient-stops))] from-accent-500/15 via-transparent to-transparent pointer-events-none" />

        <div className="relative z-10 flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-accent-400" />
          <span className="text-sm font-semibold tracking-wide text-brand-200">
            Verified Partner Guarantee
          </span>
        </div>

        <div className="relative z-10 space-y-6 max-w-lg">
          <h2 className="font-heading text-4xl font-extrabold tracking-tight leading-tight">
            {role === UserRole.PROVIDER
              ? 'Grow your local service business with 0% upfront listing fees.'
              : 'Discover certified professionals right in your neighborhood.'}
          </h2>

          <p className="text-base text-brand-100/80 leading-relaxed">
            {role === UserRole.PROVIDER
              ? 'Receive verified booking requests, manage your schedule with recurring weekly availability, and enjoy guaranteed automated payouts.'
              : 'Select exact convenient time slots with instant confirmation. No unexpected delays or endless phone haggling.'}
          </p>

          <ul className="space-y-3 pt-2 text-sm text-brand-200">
            <li className="flex items-center gap-2.5">
              <Check className="w-4 h-4 text-emerald-400 stroke-[3]" />
              <span>Full UPI & Netbanking payment support via Razorpay test mode</span>
            </li>

            <li className="flex items-center gap-2.5">
              <Check className="w-4 h-4 text-emerald-400 stroke-[3]" />
              <span>In-app messaging and live appointment tracking</span>
            </li>

            <li className="flex items-center gap-2.5">
              <Check className="w-4 h-4 text-emerald-400 stroke-[3]" />
              <span>100% transparent pricing and GST invoices</span>
            </li>
          </ul>
        </div>

        <div className="relative z-10 text-xs text-brand-400/80">
          &copy; {new Date().getFullYear()} Bookwise Technologies India Pvt Ltd.
        </div>
      </div>
    </div>
  );
}
