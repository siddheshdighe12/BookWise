'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  Briefcase,
  MapPin,
  IndianRupee,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ChevronRight,
  FileText,
  Clock,
  Layers,
} from 'lucide-react';

import { Logo } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ThemeToggle } from '@/components/theme-toggle';
import { useAuthStore } from '@/stores/authStore';
import { ApiClient } from '@/lib/api';
import { CITY_CONFIG } from '@bookwise/shared';

interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  description?: string;
  icon?: string;
}

export default function ProviderOnboardingPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading: isAuthLoading, checkSession } = useAuthStore();

  const [categories, setCategories] = React.useState<CategoryItem[]>([]);
  const [loadingCategories, setLoadingCategories] = React.useState(true);
  const [categoryError, setCategoryError] = React.useState<string | null>(null);
  const [authTimedOut, setAuthTimedOut] = React.useState(false);

  // Form Fields
  const [businessName, setBusinessName] = React.useState('');
  const [categoryId, setCategoryId] = React.useState('');
  const [hourlyRate, setHourlyRate] = React.useState('450');
  const [selectedAreaSlug, setSelectedAreaSlug] = React.useState(CITY_CONFIG.areas[0]?.slug || '');
  const [address, setAddress] = React.useState('');
  const [postalCode, setPostalCode] = React.useState(CITY_CONFIG.areas[0]?.pin || '');
  const [bio, setBio] = React.useState('');

  // Submission & Validation State
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [formErrors, setFormErrors] = React.useState<Record<string, string>>({});
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [isSuccess, setIsSuccess] = React.useState(false);

  // 1. Session verification with safety fallback timeout (never stuck infinitely)
  React.useEffect(() => {
    let isMounted = true;
    checkSession().finally(() => {
      // Completed session check
    });

    const timeout = setTimeout(() => {
      if (isMounted) {
        setAuthTimedOut(true);
      }
    }, 4000);

    return () => {
      isMounted = false;
      clearTimeout(timeout);
    };
  }, [checkSession]);

  const isVerifyingAuth = isAuthLoading && !authTimedOut;

  // 2. Auth Gate: Redirect if unauthenticated or already a provider
  React.useEffect(() => {
    if (!isVerifyingAuth) {
      if (!isAuthenticated) {
        router.push('/auth/login?redirect=/provider/onboarding');
      } else if (user?.role === 'PROVIDER') {
        router.push('/dashboard/provider');
      }
    }
  }, [isAuthenticated, isVerifyingAuth, user, router]);

  // 3. Load Categories from Real Backend API
  const loadCategories = React.useCallback(async () => {
    setLoadingCategories(true);
    setCategoryError(null);
    try {
      const res = await ApiClient.get<CategoryItem[]>('/categories');
      if (res.success && Array.isArray(res.data) && res.data.length > 0) {
        setCategories(res.data);
        setCategoryId(res.data[0].id);
      } else if (res.success && Array.isArray(res.data) && res.data.length === 0) {
        setCategories([]);
        setCategoryId('');
      } else {
        setCategories([]);
        setCategoryId('');
        setCategoryError(res.error?.message || 'Failed to load service categories from server.');
      }
    } catch (err: any) {
      console.error('Failed to load categories:', err);
      setCategories([]);
      setCategoryId('');
      setCategoryError(err?.message || 'Could not connect to service categories endpoint.');
    } finally {
      setLoadingCategories(false);
    }
  }, []);

  React.useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  // Update PIN code when locality selection changes
  const handleAreaChange = (slug: string) => {
    setSelectedAreaSlug(slug);
    const area = CITY_CONFIG.areas.find((a) => a.slug === slug);
    if (area?.pin) {
      setPostalCode(area.pin);
      clearFieldError('postalCode');
    }
  };

  const clearFieldError = (field: string) => {
    if (formErrors[field]) {
      setFormErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (serverError) setServerError(null);
  };

  // Form Validation
  const validate = (): boolean => {
    const errors: Record<string, string> = {};

    if (!businessName.trim() || businessName.trim().length < 2) {
      errors.businessName = 'Business or display name must be at least 2 characters.';
    }

    if (!categoryId || categories.length === 0) {
      errors.categoryId = 'Please select a valid service category.';
    }

    const rateNum = Number(hourlyRate);
    if (hourlyRate && (isNaN(rateNum) || rateNum < 100 || rateNum > 100000)) {
      errors.hourlyRate = 'Base hourly rate must be between ₹100 and ₹1,00,000.';
    }

    if (!address.trim() || address.trim().length < 5) {
      errors.address = 'Please enter your street address or workshop location (at least 5 characters).';
    }

    if (!postalCode.trim() || !/^\d{6}$/.test(postalCode.trim())) {
      errors.postalCode = 'Please enter a valid 6-digit Indian postal PIN code.';
    }

    if (!bio.trim() || bio.trim().length < 20) {
      errors.bio = 'Please write at least 20 characters describing your skills and experience.';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!validate()) return;

    setIsSubmitting(true);
    setServerError(null);

    // Resolve geographic coordinates
    const selectedArea = CITY_CONFIG.areas.find((a) => a.slug === selectedAreaSlug);
    const latitude = selectedArea?.lat || CITY_CONFIG.center.lat;
    const longitude = selectedArea?.lng || CITY_CONFIG.center.lng;

    const payload = {
      businessName: businessName.trim(),
      categoryId,
      hourlyRate: hourlyRate ? Number(hourlyRate) : undefined,
      address: address.trim(),
      city: CITY_CONFIG.name,
      state: CITY_CONFIG.state,
      postalCode: postalCode.trim(),
      latitude,
      longitude,
      serviceRadiusKm: 15,
      bio: bio.trim(),
    };

    try {
      const res = await ApiClient.post('/providers/onboard', payload);

      if (res.success) {
        setIsSuccess(true);
        // Refresh authenticated user to reflect role promotion to PROVIDER
        await checkSession();
        // Redirect to provider management dashboard
        setTimeout(() => {
          router.push('/dashboard/provider');
        }, 1200);
      } else {
        if (res.error?.code === 'ALREADY_EXISTS') {
          // If already registered as provider, refresh session and redirect
          await checkSession();
          router.push('/dashboard/provider');
        } else if (res.error?.details && Array.isArray(res.error.details)) {
          const fieldMap: Record<string, string> = {};
          for (const d of res.error.details) {
            if (d.path) fieldMap[d.path] = d.message;
          }
          setFormErrors(fieldMap);
          setServerError(res.error.message || 'Please correct the highlighted fields.');
        } else {
          setServerError(res.error?.message || 'Failed to complete provider registration. Please try again.');
        }
      }
    } catch (err: any) {
      setServerError(err?.message || 'An unexpected error occurred. Please check your network connection.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isVerifyingAuth) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F8F6F1] dark:bg-[#0E1624] gap-4">
        <div className="w-10 h-10 border-4 border-[#17243A] dark:border-[#E9A23B] border-t-transparent rounded-full animate-spin" />
        <p className="text-xs text-[#64748B] dark:text-[#82978A] font-medium">Verifying session...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F8F6F1] dark:bg-[#0E1624] gap-4">
        <div className="w-10 h-10 border-4 border-[#17243A] dark:border-[#E9A23B] border-t-transparent rounded-full animate-spin" />
        <p className="text-xs text-[#64748B] dark:text-[#82978A] font-medium">Redirecting to login...</p>
      </div>
    );
  }

  if (user?.role === 'PROVIDER') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F8F6F1] dark:bg-[#0E1624] gap-4">
        <div className="w-10 h-10 border-4 border-[#17243A] dark:border-[#E9A23B] border-t-transparent rounded-full animate-spin" />
        <p className="text-xs text-[#64748B] dark:text-[#82978A] font-medium">Redirecting to provider dashboard...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F6F1] dark:bg-[#0E1624] text-[#17243A] dark:text-[#F8F6F1] flex flex-col justify-between">
      {/* Top Header */}
      <header className="border-b border-[#E6E8EB] dark:border-[#1E2B40] bg-white/95 dark:bg-[#0E1624]/95 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Logo />
          <div className="flex items-center gap-3">
            <span className="text-xs text-[#64748B] dark:text-[#82978A] hidden sm:inline">
              Signed in as <strong className="text-[#17243A] dark:text-[#F8F6F1]">{user?.name || user?.email}</strong>
            </span>
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Content Form */}
      <main className="max-w-2xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 flex-1">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="space-y-6"
        >
          {/* Progress / Step Badge */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge variant="brand" size="sm" className="gap-1.5 py-1 px-3">
              <Sparkles className="w-3.5 h-3.5 text-[#E9A23B]" />
              <span>Step 2 of 2: Provider Business Profile</span>
            </Badge>
            <span className="text-xs text-[#64748B] dark:text-[#82978A] font-medium">Admin Review Required for Public Listing</span>
          </div>

          {/* Heading */}
          <div>
            <h1 className="text-2xl sm:text-3xl font-heading font-bold text-[#17243A] dark:text-[#F8F6F1] tracking-tight">
              Complete Your Service Provider Listing
            </h1>
            <p className="mt-2 text-xs sm:text-sm text-[#64748B] dark:text-[#82978A]">
              Tell customers in {CITY_CONFIG.name} about your business, craft specialty, and rates so you can start receiving direct bookings.
            </p>
          </div>

          {/* Category Load Error Banner */}
          {categoryError && (
            <div className="p-4 rounded-2xl bg-[#C94C4C]/10 border border-[#C94C4C]/30 flex items-start justify-between gap-3 text-[#C94C4C]">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <div className="text-xs sm:text-sm">
                  <p className="font-bold">Unable to Load Categories</p>
                  <p className="mt-1 text-xs">{categoryError}</p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => loadCategories()}
                className="shrink-0 text-xs h-8"
              >
                Retry
              </Button>
            </div>
          )}

          {/* Uninitialized Categories Notice */}
          {!loadingCategories && !categoryError && categories.length === 0 && (
            <div className="p-4 rounded-2xl bg-[#E9A23B]/15 border border-[#E9A23B]/40 flex items-start gap-3 text-[#9A5E08] dark:text-[#E9A23B] text-xs sm:text-sm">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Service Categories Not Initialized</p>
                <p className="mt-1 text-xs">
                  No service categories were found in the database. Please initialize categories in the database (e.g. by running <code className="px-1.5 py-0.5 rounded bg-white/60 dark:bg-[#0E1624] font-mono text-[11px]">npm run db:seed:categories</code>) before onboarding as a provider.
                </p>
              </div>
            </div>
          )}

          {/* Success Banner */}
          {isSuccess && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="p-4 rounded-2xl bg-[#25845A]/15 border border-[#25845A]/30 flex items-center gap-3 text-[#25845A]"
            >
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <div className="text-sm font-medium">
                <strong>Profile Created Successfully!</strong> Your provider application has been submitted for administrative verification. Loading your management console...
              </div>
            </motion.div>
          )}

          {/* Error Banner */}
          {serverError && (
            <div className="p-4 rounded-2xl bg-[#C94C4C]/10 border border-[#C94C4C]/30 flex items-start gap-3 text-[#C94C4C]">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm font-medium">{serverError}</div>
            </div>
          )}

          {/* Main Card Form */}
          <Card className="p-6 sm:p-8 rounded-3xl border-[#E6E8EB] dark:border-[#1E2B40] bg-white dark:bg-[#141F30] shadow-elevation-1">
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              {/* Business Name */}
              <Input
                label="Business or Brand Name"
                required
                value={businessName}
                onChange={(e) => {
                  setBusinessName(e.target.value);
                  clearFieldError('businessName');
                }}
                error={formErrors.businessName}
                placeholder="e.g. Sawant Electrical Works, VoltCare Repairs"
                leftIcon={<Briefcase className="w-4 h-4" />}
                helperText="This will be publicly displayed on your search listing and customer invoices."
              />

              {/* Service Category */}
              <div className="space-y-1.5 text-left">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#17243A] dark:text-[#F8F6F1]/90">
                  Primary Service Category <span className="text-[#C94C4C]">*</span>
                </label>
                <div className="relative">
                  <select
                    value={categoryId}
                    onChange={(e) => {
                      setCategoryId(e.target.value);
                      clearFieldError('categoryId');
                    }}
                    disabled={loadingCategories || categories.length === 0}
                    className="w-full px-4 py-3 rounded-2xl border border-[#E6E8EB] dark:border-[#1E2B40] bg-[#F8F6F1] dark:bg-[#0E1624] text-[#17243A] dark:text-[#F8F6F1] text-sm font-medium focus:ring-2 focus:ring-[#E9A23B] focus:border-[#17243A] transition-all outline-none appearance-none disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {loadingCategories ? (
                      <option value="">Loading service categories...</option>
                    ) : categories.length === 0 ? (
                      <option value="">-- No service categories available --</option>
                    ) : (
                      categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))
                    )}
                  </select>
                  <Layers className="w-4 h-4 text-[#64748B] dark:text-[#82978A] absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
                {formErrors.categoryId && (
                  <p className="text-xs font-medium text-[#C94C4C]">{formErrors.categoryId}</p>
                )}
              </div>

              {/* Base Hourly Rate */}
              <Input
                label="Base Hourly Rate (INR ₹)"
                type="number"
                min={100}
                max={100000}
                value={hourlyRate}
                onChange={(e) => {
                  setHourlyRate(e.target.value);
                  clearFieldError('hourlyRate');
                }}
                error={formErrors.hourlyRate}
                placeholder="e.g. 450"
                leftIcon={<IndianRupee className="w-4 h-4" />}
                helperText="Estimated starting fee for consultations and general troubleshooting."
              />

              {/* Primary Locality */}
              <div className="space-y-1.5 text-left">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#17243A] dark:text-[#F8F6F1]/90">
                  Operating {CITY_CONFIG.name} Hub / Locality <span className="text-[#C94C4C]">*</span>
                </label>
                <select
                  value={selectedAreaSlug}
                  onChange={(e) => handleAreaChange(e.target.value)}
                  className="w-full px-4 py-3 rounded-2xl border border-[#E6E8EB] dark:border-[#1E2B40] bg-[#F8F6F1] dark:bg-[#0E1624] text-[#17243A] dark:text-[#F8F6F1] text-sm font-medium focus:ring-2 focus:ring-[#E9A23B] focus:border-[#17243A] transition-all outline-none"
                >
                  {CITY_CONFIG.areas.map((area) => (
                    <option key={area.slug} value={area.slug}>
                      {area.name} ({area.zone}) — PIN {area.pin}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-[#64748B] dark:text-[#82978A]">
                  Used for GPS geo-radius search so nearby customers find you first.
                </p>
              </div>

              {/* Street Address & Postal Code Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <Input
                    label="Street Address / Workshop"
                    required
                    value={address}
                    onChange={(e) => {
                      setAddress(e.target.value);
                      clearFieldError('address');
                    }}
                    error={formErrors.address}
                    placeholder="e.g. Shop 4, Link Road, Near Metro Station"
                    leftIcon={<MapPin className="w-4 h-4" />}
                  />
                </div>
                <div>
                  <Input
                    label="Postal PIN Code"
                    required
                    maxLength={6}
                    value={postalCode}
                    onChange={(e) => {
                      setPostalCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                      clearFieldError('postalCode');
                    }}
                    error={formErrors.postalCode}
                    placeholder="400053"
                  />
                </div>
              </div>

              {/* Bio & Skills Description */}
              <div className="space-y-1.5 text-left">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#17243A] dark:text-[#F8F6F1]/90">
                  Business Description &amp; Professional Experience <span className="text-[#C94C4C]">*</span>
                </label>
                <textarea
                  rows={4}
                  value={bio}
                  onChange={(e) => {
                    setBio(e.target.value);
                    clearFieldError('bio');
                  }}
                  placeholder="Describe your expertise, certifications, years of service, and types of home repairs handled (at least 20 characters)..."
                  className="w-full p-4 rounded-2xl border border-[#E6E8EB] dark:border-[#1E2B40] bg-[#F8F6F1] dark:bg-[#0E1624] text-[#17243A] dark:text-[#F8F6F1] text-sm focus:ring-2 focus:ring-[#E9A23B] focus:border-[#17243A] transition-all outline-none resize-none"
                />
                <div className="flex justify-between items-center text-[11px] text-[#64748B] dark:text-[#82978A]">
                  <span>Minimum 20 characters required</span>
                  <span className={bio.length < 20 ? 'text-[#9A5E08] dark:text-[#E9A23B]' : 'text-[#25845A] font-medium'}>
                    {bio.length} characters
                  </span>
                </div>
                {formErrors.bio && <p className="text-xs font-medium text-[#C94C4C]">{formErrors.bio}</p>}
              </div>

              {/* Submit Button */}
              <div className="pt-4 border-t border-[#E6E8EB] dark:border-[#1E2B40] flex items-center justify-between gap-4">
                <Link
                  href="/"
                  className="text-xs font-semibold text-[#64748B] hover:text-[#17243A] dark:text-[#82978A] dark:hover:text-[#F8F6F1] transition-colors"
                >
                  Cancel &amp; Return Home
                </Link>

                <Button
                  type="submit"
                  variant="amber"
                  size="lg"
                  isLoading={isSubmitting}
                  disabled={isSubmitting || loadingCategories || categories.length === 0 || !categoryId}
                  className="px-6 rounded-2xl font-bold disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span>Complete Onboarding</span>
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </div>
            </form>
          </Card>

          {/* Trust Banner */}
          <div className="p-4 rounded-2xl bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#1E2B40] flex items-center gap-3 text-[#64748B] dark:text-[#82978A] text-xs">
            <ShieldCheck className="w-5 h-5 text-[#25845A] shrink-0" />
            <span>
              Your business listing will be reviewed by our platform administrators. Once approved, your profile and verified badge will become visible in {CITY_CONFIG.name} search results.
            </span>
          </div>
        </motion.div>
      </main>

      {/* Footer Minimal */}
      <footer className="border-t border-[#E6E8EB] dark:border-[#1E2B40] py-6 text-center text-xs text-[#64748B] dark:text-[#82978A]">
        BookWise &copy; {new Date().getFullYear()} &mdash; Local Services Platform ({CITY_CONFIG.name}, India)
      </footer>
    </div>
  );
}
