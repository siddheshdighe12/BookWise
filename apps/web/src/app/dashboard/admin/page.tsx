'use client';

import * as React from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Users,
  Briefcase,
  Star,
  FileText,
  Search,
  Filter,
  Clock,
  ArrowRight,
  ExternalLink,
  ChevronRight,
  Lock,
  BarChart3,
  TrendingUp,
  DollarSign,
  Percent,
  MapPin,
  Activity,
} from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Tabs } from '@/components/ui/tabs';
import { Modal } from '@/components/ui/modal';
import { ThemeToggle } from '@/components/theme-toggle';
import { NotificationBell } from '@/components/notifications/notification-bell';
import { Footer } from '@/components/layout/footer';
import { ApiClient } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import { formatIstDateTime } from '@/lib/dateTime';
import { formatCancellationActorLabel } from '@/lib/cancellationDisplay';
import { AdminStats, AuditLogItem, ReviewFlagItem } from '@bookwise/shared';

export default function AdminDashboardPage() {
  const { user, isAuthenticated, isLoading: isAuthLoading, checkSession } = useAuthStore();
  const [activeTab, setActiveTab] = React.useState<string>('flags');
  const [stats, setStats] = React.useState<AdminStats | null>(null);
  const [loadingStats, setLoadingStats] = React.useState(true);

  // Flags state
  const [flags, setFlags] = React.useState<ReviewFlagItem[]>([]);
  const [flagsLoading, setFlagsLoading] = React.useState(true);
  const [flagFilter, setFlagFilter] = React.useState<string>('pending');
  const [resolvingId, setResolvingId] = React.useState<string | null>(null);

  // Providers verification state
  const [providers, setProviders] = React.useState<any[]>([]);
  const [providersLoading, setProvidersLoading] = React.useState(false);
  const [providerSearch, setProviderSearch] = React.useState('');
  const [providerStatusFilter, setProviderStatusFilter] = React.useState<'all' | 'verified' | 'unverified'>('all');
  const [togglingProviderId, setTogglingProviderId] = React.useState<string | null>(null);
  const [selectedProviderDetail, setSelectedProviderDetail] = React.useState<any | null>(null);
  const [rejectTargetProvider, setRejectTargetProvider] = React.useState<any | null>(null);
  const [rejectionReason, setRejectionReason] = React.useState('');

  // Customers state
  const [customers, setCustomers] = React.useState<any[]>([]);
  const [customersLoading, setCustomersLoading] = React.useState(false);
  const [customerSearch, setCustomerSearch] = React.useState('');
  const [customerStatusFilter, setCustomerStatusFilter] = React.useState<'all' | 'active' | 'disabled'>('all');
  const [togglingCustomerId, setTogglingCustomerId] = React.useState<string | null>(null);
  const [selectedCustomerDetail, setSelectedCustomerDetail] = React.useState<any | null>(null);

  // Bookings state
  const [bookings, setBookings] = React.useState<any[]>([]);
  const [bookingsLoading, setBookingsLoading] = React.useState(false);
  const [bookingSearch, setBookingSearch] = React.useState('');
  const [bookingStatusFilter, setBookingStatusFilter] = React.useState<string>('all');
  const [selectedBookingDetail, setSelectedBookingDetail] = React.useState<any | null>(null);

  // All Reviews moderation state
  const [reviewSubTab, setReviewSubTab] = React.useState<'flagged' | 'all_reviews'>('flagged');
  const [allReviews, setAllReviews] = React.useState<any[]>([]);
  const [allReviewsLoading, setAllReviewsLoading] = React.useState(false);
  const [reviewFilter, setReviewFilter] = React.useState<'all' | 'visible' | 'flagged'>('all');
  const [moderatingReviewId, setModeratingReviewId] = React.useState<string | null>(null);

  // Audit logs state
  const [auditLogs, setAuditLogs] = React.useState<AuditLogItem[]>([]);
  const [logsLoading, setLogsLoading] = React.useState(false);

  // Analytics state
  const [analyticsData, setAnalyticsData] = React.useState<any>(null);
  const [analyticsLoading, setAnalyticsLoading] = React.useState(false);

  // Error banner
  const [tabError, setTabError] = React.useState<string | null>(null);

  // Toast
  const [toastMessage, setToastMessage] = React.useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  React.useEffect(() => {
    checkSession();
  }, [checkSession]);

  const fetchStats = React.useCallback(async () => {
    setLoadingStats(true);
    try {
      const res = await ApiClient.get<AdminStats>('/admin/stats');
      if (res.success && res.data) {
        setStats(res.data);
      }
    } catch (err) {
      console.error('Failed to load admin stats:', err);
    } finally {
      setLoadingStats(false);
    }
  }, []);

  const fetchFlags = React.useCallback(async () => {
    setFlagsLoading(true);
    try {
      const res = await ApiClient.get<{ flags: ReviewFlagItem[] }>(
        `/admin/reviews/flagged?status=${flagFilter}`
      );
      if (res.success && res.data) {
        setFlags(res.data.flags || []);
      }
    } catch (err) {
      console.error('Failed to load review flags:', err);
    } finally {
      setFlagsLoading(false);
    }
  }, [flagFilter]);

  const fetchProviders = React.useCallback(async () => {
    setProvidersLoading(true);
    setTabError(null);
    try {
      const params = new URLSearchParams({ status: providerStatusFilter });
      if (providerSearch.trim()) params.set('search', providerSearch.trim());
      const res = await ApiClient.get<any[]>(`/admin/providers?${params.toString()}`);
      if (res.success && res.data) {
        setProviders(res.data || []);
      } else {
        setTabError(res.error?.message || 'Failed to load providers.');
      }
    } catch {
      setTabError('Failed to load providers.');
    } finally {
      setProvidersLoading(false);
    }
  }, [providerStatusFilter, providerSearch]);

  const fetchCustomers = React.useCallback(async () => {
    setCustomersLoading(true);
    setTabError(null);
    try {
      const params = new URLSearchParams({ status: customerStatusFilter });
      if (customerSearch.trim()) params.set('search', customerSearch.trim());
      const res = await ApiClient.get<{ customers: any[] }>(`/admin/customers?${params.toString()}`);
      if (res.success && res.data) {
        setCustomers(res.data.customers || []);
      } else {
        setTabError(res.error?.message || 'Failed to load customers.');
      }
    } catch {
      setTabError('Failed to load customers.');
    } finally {
      setCustomersLoading(false);
    }
  }, [customerStatusFilter, customerSearch]);

  const fetchBookings = React.useCallback(async () => {
    setBookingsLoading(true);
    setTabError(null);
    try {
      const params = new URLSearchParams({ status: bookingStatusFilter });
      if (bookingSearch.trim()) params.set('search', bookingSearch.trim());
      const res = await ApiClient.get<{ bookings: any[] }>(`/admin/bookings?${params.toString()}`);
      if (res.success && res.data) {
        setBookings(res.data.bookings || []);
      } else {
        setTabError(res.error?.message || 'Failed to load bookings.');
      }
    } catch {
      setTabError('Failed to load bookings.');
    } finally {
      setBookingsLoading(false);
    }
  }, [bookingStatusFilter, bookingSearch]);

  const fetchAllReviews = React.useCallback(async () => {
    setAllReviewsLoading(true);
    setTabError(null);
    try {
      const res = await ApiClient.get<{ reviews: any[] }>(`/admin/reviews?status=${reviewFilter}`);
      if (res.success && res.data) {
        setAllReviews(res.data.reviews || []);
      } else {
        setTabError(res.error?.message || 'Failed to load reviews.');
      }
    } catch {
      setTabError('Failed to load reviews.');
    } finally {
      setAllReviewsLoading(false);
    }
  }, [reviewFilter]);

  const fetchAuditLogs = React.useCallback(async () => {
    setLogsLoading(true);
    setTabError(null);
    try {
      const res = await ApiClient.get<{ logs: AuditLogItem[] }>('/admin/audit-logs');
      if (res.success && res.data) {
        setAuditLogs(res.data.logs || []);
      } else {
        setTabError(res.error?.message || 'Failed to load audit logs.');
      }
    } catch {
      setTabError('Unable to reach server while loading audit logs.');
    } finally {
      setLogsLoading(false);
    }
  }, []);

  const fetchAnalytics = React.useCallback(async () => {
    setAnalyticsLoading(true);
    try {
      const res = await ApiClient.get<any>('/admin/analytics');
      if (res.success && res.data) {
        setAnalyticsData(res.data);
      }
    } catch (err) {
      console.error('Failed to load analytics:', err);
    } finally {
      setAnalyticsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (isAuthenticated && user?.role === 'ADMIN') {
      fetchStats();
    }
  }, [isAuthenticated, user?.role, fetchStats]);

  React.useEffect(() => {
    if (!isAuthenticated || user?.role !== 'ADMIN') return;
    if (activeTab === 'flags') {
      if (reviewSubTab === 'flagged') fetchFlags();
      else fetchAllReviews();
    }
    if (activeTab === 'providers') fetchProviders();
    if (activeTab === 'customers') fetchCustomers();
    if (activeTab === 'bookings') fetchBookings();
    if (activeTab === 'logs') fetchAuditLogs();
    if (activeTab === 'analytics') fetchAnalytics();
  }, [
    activeTab,
    reviewSubTab,
    flagFilter,
    reviewFilter,
    isAuthenticated,
    user?.role,
    fetchFlags,
    fetchAllReviews,
    fetchProviders,
    fetchCustomers,
    fetchBookings,
    fetchAuditLogs,
    fetchAnalytics,
  ]);

  // Resolve a flagged review
  const handleResolveFlag = async (
    flagId: string,
    decision: 'resolved_removed' | 'resolved_kept'
  ) => {
    setResolvingId(flagId);
    try {
      const res = await ApiClient.post(`/admin/reviews/${flagId}/resolve`, {
        decision,
        adminNotes: `Resolved by ${user?.name || 'Administrator'} via Admin Dashboard`,
      });

      if (res.success) {
        showToast(
          decision === 'resolved_removed'
            ? 'Review removed and provider ratings dynamically recalculated!'
            : 'Flag dismissed. Review approved and retained.'
        );
        fetchFlags();
        fetchStats();
      }
    } catch (err) {
      console.error('Failed to resolve flag:', err);
    } finally {
      setResolvingId(null);
    }
  };

  // Toggle provider verification status (approve or reject/revoke with optional reason)
  const handleToggleVerification = async (
    providerId: string,
    targetVerified: boolean,
    reason?: string
  ) => {
    setTogglingProviderId(providerId);
    try {
      const res = await ApiClient.patch(`/admin/providers/${providerId}/verify`, {
        isVerified: targetVerified,
        ...(reason ? { reason } : {}),
      });

      if (res.success) {
        setProviders((prev) =>
          prev.map((p) => (p.id === providerId ? { ...p, isVerified: targetVerified } : p))
        );
        showToast(
          targetVerified
            ? 'Provider approved and visible in public search!'
            : 'Provider verification revoked / application rejected.'
        );
        fetchStats();
      } else {
        showToast(res.error?.message || 'Failed to update provider verification.');
      }
    } catch {
      showToast('Failed to update provider verification.');
    } finally {
      setTogglingProviderId(null);
      setRejectTargetProvider(null);
      setRejectionReason('');
    }
  };

  // Soft-disable or reactivate customer account
  const handleToggleCustomerStatus = async (customer: any) => {
    const nextDisabled = !customer.isDisabled;
    setTogglingCustomerId(customer.id);
    try {
      const res = await ApiClient.patch(`/admin/customers/${customer.id}/status`, {
        disabled: nextDisabled,
      });
      if (res.success) {
        setCustomers((prev) =>
          prev.map((c) => (c.id === customer.id ? { ...c, isDisabled: nextDisabled } : c))
        );
        showToast(
          nextDisabled ? `Account disabled for ${customer.email}` : `Account reactivated for ${customer.email}`
        );
      } else {
        showToast(res.error?.message || 'Failed to update customer status.');
      }
    } catch {
      showToast('Failed to update customer status.');
    } finally {
      setTogglingCustomerId(null);
    }
  };

  // Moderate any review visibility (hide or restore without deleting)
  const handleModerateReview = async (review: any) => {
    const nextFlagged = !review.isFlagged;
    setModeratingReviewId(review.id);
    try {
      const res = await ApiClient.patch(`/admin/reviews/${review.id}/moderate`, {
        isFlagged: nextFlagged,
        reason: nextFlagged ? 'Moderated by administrator' : undefined,
      });
      if (res.success) {
        setAllReviews((prev) =>
          prev.map((r) => (r.id === review.id ? { ...r, isFlagged: nextFlagged } : r))
        );
        showToast(nextFlagged ? 'Review hidden from public listings.' : 'Review restored to public listings.');
        fetchStats();
      } else {
        showToast(res.error?.message || 'Failed to moderate review.');
      }
    } catch {
      showToast('Failed to moderate review.');
    } finally {
      setModeratingReviewId(null);
    }
  };

  const filteredProviders = providers.filter(
    (p) =>
      (providerStatusFilter === 'all' ||
        (providerStatusFilter === 'verified' ? p.isVerified : !p.isVerified)) &&
      (p.businessName.toLowerCase().includes(providerSearch.toLowerCase()) ||
        (p.category?.name || '').toLowerCase().includes(providerSearch.toLowerCase()) ||
        (p.city || '').toLowerCase().includes(providerSearch.toLowerCase()) ||
        (p.user?.email || '').toLowerCase().includes(providerSearch.toLowerCase()))
  );

  if (isAuthLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8F6F1] dark:bg-[#0E1624]">
        <div className="w-10 h-10 border-4 border-[#17243A] dark:border-[#E9A23B] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#F8F6F1] dark:bg-[#0E1624] flex flex-col justify-between">
        <header className="sticky top-0 z-50 bg-white/95 dark:bg-[#0E1624]/95 backdrop-blur-md border-b border-[#E6E8EB] dark:border-[#1E2B40]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
            <Logo size="sm" />
            <ThemeToggle />
          </div>
        </header>
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto">
          <div className="w-12 h-12 rounded-2xl bg-[#E9A23B]/15 text-[#9A5E08] dark:text-[#E9A23B] flex items-center justify-center mb-4">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-heading font-bold text-[#17243A] dark:text-[#F8F6F1]">Admin Authentication Required</h2>
          <p className="text-xs text-[#64748B] dark:text-[#82978A] mt-2 mb-6">
            Please log in with an administrator account to access the Trust &amp; Safety console.
          </p>
          <Link href="/auth/login?redirect=/dashboard/admin">
            <Button variant="amber" size="md">
              Log In to Admin Console
            </Button>
          </Link>
        </div>
        <Footer />
      </div>
    );
  }

  if (user?.role !== 'ADMIN') {
    return (
      <div className="min-h-screen bg-[#F8F6F1] dark:bg-[#0E1624] flex flex-col justify-between">
        <header className="sticky top-0 z-50 bg-white/95 dark:bg-[#0E1624]/95 backdrop-blur-md border-b border-[#E6E8EB] dark:border-[#1E2B40]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
            <Logo size="sm" />
            <ThemeToggle />
          </div>
        </header>
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto">
          <div className="w-12 h-12 rounded-2xl bg-[#C94C4C]/15 text-[#C94C4C] flex items-center justify-center mb-4">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-heading font-bold text-[#17243A] dark:text-[#F8F6F1]">Access Denied</h2>
          <p className="text-xs text-[#64748B] dark:text-[#82978A] mt-2 mb-6">
            Your account ({user?.email}) does not have administrator privileges.
          </p>
          <Link href="/">
            <Button variant="outline" size="md">
              Return to Homepage
            </Button>
          </Link>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F6F1] dark:bg-[#0E1624] flex flex-col justify-between overflow-x-clip">
      {/* Top Navbar */}
      <header className="sticky top-0 z-50 bg-white/95 dark:bg-[#0E1624]/95 backdrop-blur-md border-b border-[#E6E8EB] dark:border-[#1E2B40]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Logo size="sm" className="shrink-0" />
            <div className="hidden sm:flex items-center gap-2">
              <span className="text-xs font-bold text-[#64748B] dark:text-[#82978A] uppercase tracking-widest">
                Admin Console
              </span>
              <Badge variant="brand" size="sm">
                Moderation Mode
              </Badge>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <Link href="/bookings" className="hidden md:inline-flex">
              <Button variant="ghost" size="sm">
                My Bookings
              </Button>
            </Link>
            <Link href="/providers" className="hidden md:inline-flex">
              <Button variant="ghost" size="sm">
                Directory
              </Button>
            </Link>
            <NotificationBell />
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Admin Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 sm:pb-10 flex-1 w-full">
        {/* Toast */}
        <AnimatePresence>
          {toastMessage && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="fixed top-20 right-6 z-50 p-4 rounded-2xl bg-[#17243A] text-[#F8F6F1] dark:bg-[#F8F6F1] dark:text-[#17243A] shadow-elevation-2 flex items-center gap-2.5 text-xs font-bold"
            >
              <CheckCircle2 className="w-4 h-4 text-[#25845A]" />
              <span>{toastMessage}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Dashboard Title & Overview */}
        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-heading font-bold text-[#17243A] dark:text-[#F8F6F1] tracking-tight">
            Trust &amp; Safety Administration
          </h1>
          <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#82978A] mt-1">
            Review reported customer reviews, monitor anti-fraud flags, manage provider verification badges, and inspect system audit trails.
          </p>
        </div>

        {/* KPI Metrics Cards (Real Database Values) */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-4 mb-6">
          <Card className="p-3 sm:p-5 rounded-2xl sm:rounded-3xl bg-white dark:bg-[#141F30] border-[#E6E8EB] dark:border-[#1E2B40]">
            <div className="flex items-center justify-between text-[#64748B] dark:text-[#82978A] mb-1.5 sm:mb-2">
              <span className="text-[11px] sm:text-xs font-semibold">Customers</span>
              <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#233B5D] dark:text-[#82978A]" />
            </div>
            <div className="text-lg sm:text-2xl font-extrabold text-[#17243A] dark:text-[#F8F6F1] tabular-nums">
              {loadingStats ? '...' : stats?.totalCustomers || 0}
            </div>
            <span className="text-[10px] sm:text-[11px] text-[#64748B] dark:text-[#82978A] tabular-nums">
              {stats?.totalUsers || 0} total users
            </span>
          </Card>

          <Card className="p-3 sm:p-5 rounded-2xl sm:rounded-3xl bg-white dark:bg-[#141F30] border-[#E6E8EB] dark:border-[#1E2B40]">
            <div className="flex items-center justify-between text-[#64748B] dark:text-[#82978A] mb-1.5 sm:mb-2">
              <span className="text-[11px] sm:text-xs font-semibold">Providers</span>
              <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#25845A]" />
            </div>
            <div className="text-lg sm:text-2xl font-extrabold text-[#17243A] dark:text-[#F8F6F1] tabular-nums">
              {loadingStats ? '...' : stats?.totalProviders || 0}
            </div>
            <span className="text-[10px] sm:text-[11px] text-[#25845A] font-semibold tabular-nums">
              {stats?.verifiedProviders || 0} verified &bull; {stats?.pendingProviders ?? 0} pending
            </span>
          </Card>

          <Card className="p-3 sm:p-5 rounded-2xl sm:rounded-3xl bg-white dark:bg-[#141F30] border-[#E6E8EB] dark:border-[#1E2B40]">
            <div className="flex items-center justify-between text-[#64748B] dark:text-[#82978A] mb-1.5 sm:mb-2">
              <span className="text-[11px] sm:text-xs font-semibold">Bookings</span>
              <Briefcase className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#17243A] dark:text-[#E9A23B]" />
            </div>
            <div className="text-lg sm:text-2xl font-extrabold text-[#17243A] dark:text-[#F8F6F1] tabular-nums">
              {loadingStats ? '...' : stats?.totalBookings || 0}
            </div>
            <span className="text-[10px] sm:text-[11px] text-[#64748B] dark:text-[#82978A] font-semibold tabular-nums">
              {stats?.confirmedBookings ?? 0} confirmed &bull; {stats?.cancelledBookings ?? 0} cancelled
            </span>
          </Card>

          <Card className="p-3 sm:p-5 rounded-2xl sm:rounded-3xl bg-white dark:bg-[#141F30] border-[#E6E8EB] dark:border-[#1E2B40]">
            <div className="flex items-center justify-between text-[#64748B] dark:text-[#82978A] mb-1.5 sm:mb-2">
              <span className="text-[11px] sm:text-xs font-semibold">Booking Value</span>
              <DollarSign className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#E9A23B]" />
            </div>
            <div className="text-lg sm:text-2xl font-extrabold text-[#17243A] dark:text-[#E9A23B] tabular-nums">
              {loadingStats ? '...' : `₹${(stats?.totalBookingValue || 0).toLocaleString('en-IN')}`}
            </div>
            <span className="text-[10px] sm:text-[11px] text-[#64748B] dark:text-[#82978A] tabular-nums">
              Collected: ₹{(stats?.collectedPaymentRevenue || 0).toLocaleString('en-IN')}
            </span>
          </Card>

          <Card className="p-3 sm:p-5 rounded-2xl sm:rounded-3xl bg-white dark:bg-[#141F30] border-[#E6E8EB] dark:border-[#1E2B40] col-span-2 lg:col-span-1">
            <div className="flex items-center justify-between text-[#64748B] dark:text-[#82978A] mb-1.5 sm:mb-2">
              <span className="text-[11px] sm:text-xs font-semibold">Flagged</span>
              <ShieldAlert className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#C94C4C]" />
            </div>
            <div className="text-lg sm:text-2xl font-extrabold text-[#17243A] dark:text-[#F8F6F1] tabular-nums">
              {loadingStats ? '...' : stats?.pendingFlagsCount || 0}
            </div>
            <span className="text-[10px] sm:text-[11px] text-[#C94C4C] font-semibold tabular-nums">
              {stats?.totalReviewsCount || 0} total reviews
            </span>
          </Card>
        </div>

        {/* Recent Activity Summary */}
        {(stats?.recentBookings?.length || stats?.recentProviders?.length) ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
            <Card className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#141F30] border-[#E6E8EB] dark:border-[#1E2B40]">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-[#82978A]">Recent Bookings</h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('bookings')}
                  className="text-[11px] font-semibold text-[#17243A] dark:text-[#E9A23B] hover:underline"
                >
                  View all
                </button>
              </div>
              {stats?.recentBookings?.length ? (
                <div className="space-y-2 text-xs">
                  {stats.recentBookings.map((b) => (
                    <div key={b.id} className="flex items-center justify-between py-1.5 border-b last:border-0 border-[#E6E8EB] dark:border-[#1E2B40]">
                      <div>
                        <span className="font-mono font-bold text-[#9A5E08] dark:text-[#E9A23B]">{b.bookingNumber}</span>{' '}
                        <span className="text-[#17243A] dark:text-[#F8F6F1] font-medium">{b.serviceTitle}</span>
                        <div className="text-[11px] text-[#64748B] dark:text-[#82978A]">
                          {b.customerName} &rarr; {b.providerName} &bull; {formatIstDateTime(b.startTs)}
                        </div>
                      </div>
                      <div className="text-right shrink-0 ml-2 tabular-nums">
                        <div className="font-bold text-[#17243A] dark:text-[#F8F6F1]">₹{b.totalAmount}</div>
                        <span className="text-[10px] uppercase font-bold text-[#64748B] dark:text-[#82978A]">{b.status}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#64748B] dark:text-[#82978A]">No bookings recorded yet.</p>
              )}
            </Card>

            <Card className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#141F30] border-[#E6E8EB] dark:border-[#1E2B40]">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-[#82978A]">Recent Provider Registrations</h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('providers')}
                  className="text-[11px] font-semibold text-[#17243A] dark:text-[#E9A23B] hover:underline"
                >
                  Manage
                </button>
              </div>
              {stats?.recentProviders?.length ? (
                <div className="space-y-2 text-xs">
                  {stats.recentProviders.map((p) => (
                    <div key={p.id} className="flex items-center justify-between py-1.5 border-b last:border-0 border-[#E6E8EB] dark:border-[#1E2B40]">
                      <div>
                        <span className="font-bold text-[#17243A] dark:text-[#F8F6F1]">{p.businessName}</span>
                        <div className="text-[11px] text-[#64748B] dark:text-[#82978A]">
                          {p.categoryName} &bull; {p.city}
                        </div>
                      </div>
                      <Badge variant={p.isVerified ? 'success' : 'warning'} size="sm">
                        {p.isVerified ? 'Verified' : 'Pending'}
                      </Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#64748B] dark:text-[#82978A]">No providers registered yet.</p>
              )}
            </Card>
          </div>
        ) : null}

        {tabError && (
          <div className="mb-4 p-3 rounded-xl bg-[#C94C4C]/10 border border-[#C94C4C]/30 text-xs font-medium text-[#C94C4C]">
            {tabError}
          </div>
        )}

        {/* Tab Navigation */}
        <div className="mb-6">
          <Tabs
            tabs={[
              { id: 'flags', label: `Moderation (${stats?.pendingFlagsCount || 0})` },
              { id: 'providers', label: `Providers (${stats?.totalProviders || 0})` },
              { id: 'customers', label: `Customers (${stats?.totalCustomers || 0})` },
              { id: 'bookings', label: `Bookings (${stats?.totalBookings || 0})` },
              { id: 'analytics', label: 'Analytics' },
              { id: 'logs', label: 'Audit Trail' },
            ]}
            activeTab={activeTab}
            onChange={setActiveTab}
          />
        </div>

        {/* TAB 1: MODERATION & REVIEWS */}
        {activeTab === 'flags' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setReviewSubTab('flagged')}
                  className={`text-xs font-bold px-3.5 py-1.5 rounded-xl transition-colors ${
                    reviewSubTab === 'flagged'
                      ? 'bg-[#17243A] dark:bg-[#E9A23B] text-[#F8F6F1] dark:text-[#17243A]'
                      : 'bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#1E2B40] text-[#64748B] dark:text-[#82978A]'
                  }`}
                >
                  Flagged Queue
                </button>
                <button
                  type="button"
                  onClick={() => setReviewSubTab('all_reviews')}
                  className={`text-xs font-bold px-3.5 py-1.5 rounded-xl transition-colors ${
                    reviewSubTab === 'all_reviews'
                      ? 'bg-[#17243A] dark:bg-[#E9A23B] text-[#F8F6F1] dark:text-[#17243A]'
                      : 'bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#1E2B40] text-[#64748B] dark:text-[#82978A]'
                  }`}
                >
                  All Reviews
                </button>
              </div>
            </div>

            {reviewSubTab === 'all_reviews' ? (
              <div className="space-y-4">
                <div className="flex gap-2">
                  {(['all', 'visible', 'flagged'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setReviewFilter(f)}
                      className={`text-xs font-bold px-3 py-1.5 rounded-xl capitalize transition-colors ${
                        reviewFilter === f
                          ? 'bg-[#17243A] dark:bg-[#E9A23B] text-[#F8F6F1] dark:text-[#17243A]'
                          : 'bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#1E2B40] text-[#64748B] dark:text-[#82978A]'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
                {allReviewsLoading ? (
                  <div className="py-16 text-center text-xs text-[#64748B] dark:text-[#82978A]">Loading reviews...</div>
                ) : allReviews.length === 0 ? (
                  <div className="bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#1E2B40] rounded-3xl p-12 text-center text-xs text-[#64748B] dark:text-[#82978A]">
                    No customer reviews match the selected filter.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {allReviews.map((rev) => (
                      <Card key={rev.id} className="p-4 bg-white dark:bg-[#141F30] border-[#E6E8EB] dark:border-[#1E2B40]">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-[#E6E8EB] dark:border-[#1E2B40]">
                          <div className="text-xs">
                            <span className="font-mono font-bold text-[#64748B] mr-2">#{rev.booking?.bookingNumber}</span>
                            <span className="font-bold text-[#17243A] dark:text-[#F8F6F1]">{rev.customer?.name}</span>
                            <span className="text-[#64748B] dark:text-[#82978A]"> &rarr; {rev.provider?.businessName}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge variant={rev.isFlagged ? 'destructive' : 'success'} size="sm">
                              {rev.isFlagged ? 'Hidden / Flagged' : 'Visible'}
                            </Badge>
                            <Button
                              variant={rev.isFlagged ? 'outline' : 'destructive'}
                              size="sm"
                              disabled={moderatingReviewId === rev.id}
                              onClick={() => handleModerateReview(rev)}
                            >
                              {rev.isFlagged ? 'Restore Review' : 'Hide Review'}
                            </Button>
                          </div>
                        </div>
                        <p className="text-xs text-[#475569] dark:text-[#CBD5E1] mt-2">
                          <strong className="text-[#E9A23B] mr-1.5 tabular-nums">{rev.rating}★</strong>
                          {rev.comment}
                        </p>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <>
            {/* Filter buttons */}
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex gap-2">
                {['pending', 'resolved_removed', 'resolved_kept', 'all'].map((f) => (
                  <button
                    key={f}
                    onClick={() => setFlagFilter(f)}
                    className={`text-xs font-bold px-3 py-1.5 rounded-xl capitalize transition-colors ${
                      flagFilter === f
                        ? 'bg-[#17243A] dark:bg-[#E9A23B] text-[#F8F6F1] dark:text-[#17243A]'
                        : 'bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#1E2B40] text-[#64748B] dark:text-[#82978A]'
                    }`}
                  >
                    {f.replace('_', ' ')}
                  </button>
                ))}
              </div>
              <span className="text-xs text-[#64748B] dark:text-[#82978A] tabular-nums">{flags.length} records</span>
            </div>

            {flagsLoading ? (
              <div className="py-20 text-center text-xs text-[#64748B] dark:text-[#82978A]">
                <Clock className="w-6 h-6 animate-spin text-[#17243A] dark:text-[#E9A23B] mx-auto mb-2" />
                Loading moderation queue...
              </div>
            ) : flags.length === 0 ? (
              <div className="bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#1E2B40] rounded-3xl p-12 text-center">
                <CheckCircle2 className="w-10 h-10 text-[#25845A] mx-auto mb-3" />
                <h3 className="font-bold text-base text-[#17243A] dark:text-[#F8F6F1]">
                  Moderation Queue is Clear
                </h3>
                <p className="text-xs text-[#64748B] dark:text-[#82978A] mt-1 max-w-sm mx-auto">
                  No flagged reviews match the selected filter. The moderation engine is monitoring incoming submissions.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {flags.map((flag) => (
                  <Card
                    key={flag.id}
                    className="p-5 bg-white dark:bg-[#141F30] border-[#E6E8EB] dark:border-[#1E2B40] shadow-elevation-1 hover:shadow-elevation-2 transition-shadow"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E6E8EB] dark:border-[#1E2B40]">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-mono font-bold text-[#64748B]">
                          #{flag.review.bookingNumber}
                        </span>
                        <Badge
                          variant={
                            flag.status === 'pending'
                              ? 'destructive'
                              : flag.status === 'resolved_removed'
                              ? 'warning'
                              : 'success'
                          }
                          size="sm"
                        >
                          {flag.status.replace('_', ' ')}
                        </Badge>
                        <span className="text-[11px] font-bold uppercase tracking-wider bg-[#C94C4C]/10 text-[#C94C4C] px-2 py-0.5 rounded-md border border-[#C94C4C]/30">
                          Reason: {flag.reason.replace('_', ' ')}
                        </span>
                      </div>
                      <span className="text-xs text-[#64748B] dark:text-[#82978A]">
                        Reported by: <strong className="text-[#17243A] dark:text-[#F8F6F1]">{flag.reportedByName}</strong>
                      </span>
                    </div>

                    <div className="py-3">
                      <div className="flex items-center gap-2 mb-2">
                        <div className="flex items-center">
                          {[...Array(5)].map((_, i) => (
                            <Star
                              key={i}
                              className={`w-3.5 h-3.5 ${
                                i < flag.review.rating
                                  ? 'text-[#E9A23B] fill-[#E9A23B]'
                                  : 'text-[#CBD5E1] dark:text-[#334155]'
                              }`}
                            />
                          ))}
                        </div>
                        <span className="text-xs font-bold text-[#17243A] dark:text-[#F8F6F1]">
                          {flag.review.customerName} &bull; Reviewed {flag.review.providerName}
                        </span>
                      </div>
                      <blockquote className="text-xs sm:text-sm text-[#475569] dark:text-[#CBD5E1] bg-[#F8F6F1] dark:bg-[#0E1624] p-3.5 rounded-2xl border border-[#E6E8EB] dark:border-[#1E2B40] italic leading-relaxed">
                        &ldquo;{flag.review.comment}&rdquo;
                      </blockquote>
                      {flag.details && (
                        <p className="text-xs text-[#C94C4C] font-medium mt-2">
                          Reporter notes: {flag.details}
                        </p>
                      )}
                      {flag.adminNotes && (
                        <p className="text-xs text-[#17243A] dark:text-[#E9A23B] font-medium mt-1">
                          Admin resolution notes: {flag.adminNotes}
                        </p>
                      )}
                    </div>

                    {flag.status === 'pending' && (
                      <div className="pt-3 border-t border-[#E6E8EB] dark:border-[#1E2B40] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-2.5">
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={resolvingId === flag.id}
                          onClick={() => handleResolveFlag(flag.id, 'resolved_kept')}
                          className="text-[#64748B] hover:text-[#17243A] dark:text-[#82978A] min-h-[44px] sm:min-h-0 touch-manipulation"
                        >
                          Keep Review (Dismiss Flag)
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          disabled={resolvingId === flag.id}
                          onClick={() => handleResolveFlag(flag.id, 'resolved_removed')}
                          className="min-h-[44px] sm:min-h-0 touch-manipulation"
                        >
                          Remove Review &amp; Recalculate Rating
                        </Button>
                      </div>
                    )}
                  </Card>
                ))}
              </div>
            )}
              </>
            )}
          </div>
        )}

        {/* TAB 2: PROVIDER VERIFICATION MANAGER */}
        {activeTab === 'providers' && (
          <div className="space-y-4">
            {/* Search & Status Filter */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative max-w-md flex-1">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={providerSearch}
                  onChange={(e) => setProviderSearch(e.target.value)}
                  placeholder="Search provider by name, email, category, or city..."
                  className="w-full bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#1E2B40] pl-9 pr-4 py-2.5 rounded-2xl text-base sm:text-xs text-[#17243A] dark:text-[#F8F6F1] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#E9A23B] min-h-[44px] touch-manipulation"
                />
              </div>

              <div className="flex gap-2">
                {(['all', 'verified', 'unverified'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setProviderStatusFilter(status)}
                    className={`text-xs font-bold px-3 py-1.5 rounded-xl capitalize transition-colors ${
                      providerStatusFilter === status
                        ? 'bg-[#17243A] dark:bg-[#E9A23B] text-[#F8F6F1] dark:text-[#17243A]'
                        : 'bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#1E2B40] text-[#64748B] dark:text-[#82978A]'
                    }`}
                  >
                    {status === 'unverified' ? 'Pending / Unverified' : status}
                  </button>
                ))}
              </div>
            </div>

            {providersLoading ? (
              <div className="py-20 text-center text-xs text-[#64748B]">Loading providers...</div>
            ) : filteredProviders.length === 0 ? (
              <div className="bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#1E2B40] rounded-3xl p-12 text-center text-xs text-[#64748B]">
                No providers match your search or verification filter.
              </div>
            ) : (
              <div className="bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#1E2B40] rounded-3xl overflow-hidden shadow-elevation-1">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs min-w-[780px]">
                    <thead className="bg-[#F8F6F1] dark:bg-[#0E1624] text-[#64748B] dark:text-[#82978A] border-b border-[#E6E8EB] dark:border-[#1E2B40]">
                      <tr>
                        <th className="p-4 font-bold">Business &amp; Owner</th>
                        <th className="p-4 font-bold">Category</th>
                        <th className="p-4 font-bold">City / Location</th>
                        <th className="p-4 font-bold">Services / Bookings</th>
                        <th className="p-4 font-bold">Status</th>
                        <th className="p-4 font-bold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6E8EB] dark:divide-[#1E2B40] text-[#475569] dark:text-[#CBD5E1]">
                      {filteredProviders.map((prov) => (
                        <tr key={prov.id} className="hover:bg-[#F8F6F1]/60 dark:hover:bg-[#0E1624]/40">
                          <td className="p-4">
                            <div className="font-bold text-[#17243A] dark:text-[#F8F6F1]">{prov.businessName}</div>
                            <div className="text-[11px] text-[#64748B] dark:text-[#82978A]">
                              {prov.user?.name} ({prov.user?.email})
                            </div>
                          </td>
                          <td className="p-4">{prov.category?.name}</td>
                          <td className="p-4">{prov.city}</td>
                          <td className="p-4 tabular-nums">
                            <span className="font-semibold text-[#17243A] dark:text-[#F8F6F1]">{prov.services?.length || 0} services</span>{' '}
                            <span className="text-[#64748B]">&bull; {prov._count?.bookings || 0} bookings</span>
                          </td>
                          <td className="p-4">
                            {prov.isVerified ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#25845A] bg-[#25845A]/15 px-2.5 py-1 rounded-full">
                                <ShieldCheck className="w-3.5 h-3.5" />
                                Verified
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#9A5E08] dark:text-[#E9A23B] bg-[#E9A23B]/15 px-2.5 py-1 rounded-full">
                                Pending / Unverified
                              </span>
                            )}
                          </td>
                          <td className="p-4 text-right space-x-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setSelectedProviderDetail(prov)}
                              className="text-xs"
                            >
                              Details
                            </Button>
                            {prov.isVerified ? (
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={togglingProviderId === prov.id}
                                onClick={() => setRejectTargetProvider(prov)}
                                className="text-xs"
                              >
                                Reject / Revoke
                              </Button>
                            ) : (
                              <Button
                                variant="amber"
                                size="sm"
                                disabled={togglingProviderId === prov.id}
                                onClick={() => handleToggleVerification(prov.id, true)}
                                className="text-xs font-bold"
                              >
                                Approve Provider
                              </Button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: CUSTOMER MANAGEMENT */}
        {activeTab === 'customers' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative max-w-md flex-1">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  placeholder="Search customer by name or email..."
                  className="w-full bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#1E2B40] pl-9 pr-4 py-2.5 rounded-2xl text-base sm:text-xs text-[#17243A] dark:text-[#F8F6F1] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#E9A23B] min-h-[44px]"
                />
              </div>
              <div className="flex gap-2">
                {(['all', 'active', 'disabled'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setCustomerStatusFilter(st)}
                    className={`text-xs font-bold px-3 py-1.5 rounded-xl capitalize transition-colors ${
                      customerStatusFilter === st
                        ? 'bg-[#17243A] dark:bg-[#E9A23B] text-[#F8F6F1] dark:text-[#17243A]'
                        : 'bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#1E2B40] text-[#64748B] dark:text-[#82978A]'
                    }`}
                  >
                    {st}
                  </button>
                ))}
                <Button variant="ghost" size="sm" onClick={fetchCustomers}>
                  Search
                </Button>
              </div>
            </div>

            {customersLoading ? (
              <div className="py-16 text-center text-xs text-[#64748B]">Loading customers...</div>
            ) : customers.length === 0 ? (
              <div className="bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#1E2B40] rounded-3xl p-12 text-center text-xs text-[#64748B]">
                No customers match your search criteria.
              </div>
            ) : (
              <div className="bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#1E2B40] rounded-3xl overflow-hidden shadow-elevation-1">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs min-w-[700px]">
                    <thead className="bg-[#F8F6F1] dark:bg-[#0E1624] text-[#64748B] dark:text-[#82978A] border-b border-[#E6E8EB] dark:border-[#1E2B40]">
                      <tr>
                        <th className="p-4 font-bold">Customer</th>
                        <th className="p-4 font-bold">Phone</th>
                        <th className="p-4 font-bold">Registered</th>
                        <th className="p-4 font-bold">Bookings</th>
                        <th className="p-4 font-bold">Status</th>
                        <th className="p-4 font-bold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6E8EB] dark:divide-[#1E2B40] text-[#475569] dark:text-[#CBD5E1]">
                      {customers.map((c) => (
                        <tr key={c.id} className="hover:bg-[#F8F6F1]/60 dark:hover:bg-[#0E1624]/40">
                          <td className="p-4">
                            <div className="font-bold text-[#17243A] dark:text-[#F8F6F1]">{c.name}</div>
                            <div className="text-[11px] text-[#64748B] dark:text-[#82978A]">{c.email}</div>
                          </td>
                          <td className="p-4">{c.phone || '—'}</td>
                          <td className="p-4 tabular-nums">{formatIstDateTime(c.createdAt)}</td>
                          <td className="p-4 font-semibold tabular-nums">{c.bookingsCount}</td>
                          <td className="p-4">
                            <Badge variant={c.isDisabled ? 'destructive' : 'success'} size="sm">
                              {c.isDisabled ? 'Disabled' : 'Active'}
                            </Badge>
                          </td>
                          <td className="p-4 text-right space-x-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setSelectedCustomerDetail(c)}
                            >
                              History
                            </Button>
                            <Button
                              variant={c.isDisabled ? 'outline' : 'destructive'}
                              size="sm"
                              disabled={togglingCustomerId === c.id}
                              onClick={() => handleToggleCustomerStatus(c)}
                            >
                              {c.isDisabled ? 'Reactivate' : 'Disable'}
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: BOOKINGS MANAGEMENT (READ-ONLY) */}
        {activeTab === 'bookings' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative max-w-md flex-1">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={bookingSearch}
                  onChange={(e) => setBookingSearch(e.target.value)}
                  placeholder="Search by booking number, customer, or provider..."
                  className="w-full bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#1E2B40] pl-9 pr-4 py-2.5 rounded-2xl text-base sm:text-xs text-[#17243A] dark:text-[#F8F6F1] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#E9A23B] min-h-[44px]"
                />
              </div>
              <div className="flex gap-2 flex-wrap">
                {['all', 'pending', 'confirmed', 'completed', 'cancelled'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setBookingStatusFilter(st)}
                    className={`text-xs font-bold px-3 py-1.5 rounded-xl capitalize transition-colors ${
                      bookingStatusFilter === st
                        ? 'bg-[#17243A] dark:bg-[#E9A23B] text-[#F8F6F1] dark:text-[#17243A]'
                        : 'bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#1E2B40] text-[#64748B] dark:text-[#82978A]'
                    }`}
                  >
                    {st}
                  </button>
                ))}
                <Button variant="ghost" size="sm" onClick={fetchBookings}>
                  Refresh
                </Button>
              </div>
            </div>

            {bookingsLoading ? (
              <div className="py-16 text-center text-xs text-[#64748B]">Loading bookings...</div>
            ) : bookings.length === 0 ? (
              <div className="bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#1E2B40] rounded-3xl p-12 text-center text-xs text-[#64748B]">
                No bookings match the selected search or status filter.
              </div>
            ) : (
              <div className="bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#1E2B40] rounded-3xl overflow-hidden shadow-elevation-1">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs min-w-[780px]">
                    <thead className="bg-[#F8F6F1] dark:bg-[#0E1624] text-[#64748B] dark:text-[#82978A] border-b border-[#E6E8EB] dark:border-[#1E2B40]">
                      <tr>
                        <th className="p-4 font-bold">Booking #</th>
                        <th className="p-4 font-bold">Service &amp; Time (IST)</th>
                        <th className="p-4 font-bold">Customer</th>
                        <th className="p-4 font-bold">Provider</th>
                        <th className="p-4 font-bold">Amount</th>
                        <th className="p-4 font-bold">Status</th>
                        <th className="p-4 font-bold text-right">View</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6E8EB] dark:divide-[#1E2B40] text-[#475569] dark:text-[#CBD5E1]">
                      {bookings.map((b) => (
                        <tr key={b.id} className="hover:bg-[#F8F6F1]/60 dark:hover:bg-[#0E1624]/40">
                          <td className="p-4 font-mono font-bold text-[#9A5E08] dark:text-[#E9A23B]">{b.bookingNumber}</td>
                          <td className="p-4">
                            <div className="font-bold text-[#17243A] dark:text-[#F8F6F1]">{b.service?.title}</div>
                            <div className="text-[11px] text-[#64748B] dark:text-[#82978A] tabular-nums">{formatIstDateTime(b.startTs)}</div>
                          </td>
                          <td className="p-4">
                            <div className="text-[#17243A] dark:text-[#F8F6F1]">{b.customer?.name}</div>
                            <div className="text-[11px] text-[#64748B] dark:text-[#82978A]">{b.customer?.email}</div>
                          </td>
                          <td className="p-4">{b.provider?.businessName}</td>
                          <td className="p-4 font-bold text-[#17243A] dark:text-[#F8F6F1] tabular-nums">₹{b.totalAmount}</td>
                          <td className="p-4">
                            <Badge
                              variant={
                                b.status === 'confirmed' || b.status === 'completed'
                                  ? 'success'
                                  : b.status === 'cancelled'
                                  ? 'destructive'
                                  : 'warning'
                              }
                              size="sm"
                            >
                              {b.status}
                            </Badge>
                          </td>
                          <td className="p-4 text-right">
                            <Button variant="ghost" size="sm" onClick={() => setSelectedBookingDetail(b)}>
                              Details
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 5: SYSTEM AUDIT TRAIL */}
        {activeTab === 'logs' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#64748B] dark:text-[#82978A] font-semibold">
                Immutable Administrator Actions Log
              </span>
              <Button variant="ghost" size="sm" onClick={fetchAuditLogs}>
                Refresh Logs
              </Button>
            </div>

            {logsLoading ? (
              <div className="py-20 text-center text-xs text-[#64748B]">Loading audit trail...</div>
            ) : auditLogs.length === 0 ? (
              <div className="bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#1E2B40] rounded-3xl p-12 text-center text-xs text-[#64748B]">
                No audit entries recorded yet. Actions taken on flags and verification will appear here.
              </div>
            ) : (
              <div className="bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#1E2B40] rounded-3xl overflow-hidden shadow-elevation-1">
                <div className="divide-y divide-[#E6E8EB] dark:divide-[#1E2B40]">
                  {auditLogs.map((log) => (
                    <div key={log.id} className="p-4 hover:bg-[#F8F6F1]/60 dark:hover:bg-[#0E1624]/40 text-xs">
                      <div className="flex items-center justify-between gap-3 mb-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold bg-[#17243A] dark:bg-[#E9A23B] text-[#F8F6F1] dark:text-[#17243A] px-2 py-0.5 rounded-md">
                            {log.action}
                          </span>
                          <span className="font-bold text-[#17243A] dark:text-[#F8F6F1]">
                            by {log.adminName}
                          </span>
                        </div>
                        <span className="text-[11px] text-[#64748B] dark:text-[#82978A] tabular-nums">
                          {formatIstDateTime(log.createdAt)}
                        </span>
                      </div>
                      <p className="text-[#64748B] dark:text-[#82978A] font-mono text-[11px] mt-1 break-words">
                        Entity: {log.entityType} ({log.entityId}) &bull; Details:{' '}
                        {JSON.stringify(log.details)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 6: REAL DATABASE ANALYTICS */}
        {activeTab === 'analytics' && (
          <div className="space-y-6">
            {analyticsLoading ? (
              <div className="py-16 text-center text-xs text-[#64748B]">Loading platform analytics...</div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <Card className="p-5 bg-white dark:bg-[#141F30] border-[#E6E8EB] dark:border-[#1E2B40]">
                    <div className="flex items-center justify-between text-[#64748B] dark:text-[#82978A] mb-2">
                      <span className="text-xs font-bold uppercase tracking-wider">Total Booking Value</span>
                      <DollarSign className="w-4 h-4 text-[#E9A23B]" />
                    </div>
                    <div className="text-2xl font-heading font-extrabold text-[#17243A] dark:text-[#E9A23B] tabular-nums">
                      ₹{(stats?.totalBookingValue || 0).toLocaleString('en-IN')}
                    </div>
                    <p className="mt-1 text-[11px] text-[#64748B] dark:text-[#82978A]">Confirmed, active &amp; completed bookings</p>
                  </Card>

                  <Card className="p-5 bg-white dark:bg-[#141F30] border-[#E6E8EB] dark:border-[#1E2B40]">
                    <div className="flex items-center justify-between text-[#64748B] dark:text-[#82978A] mb-2">
                      <span className="text-xs font-bold uppercase tracking-wider">Collected Payments</span>
                      <FileText className="w-4 h-4 text-[#25845A]" />
                    </div>
                    <div className="text-2xl font-heading font-extrabold text-[#17243A] dark:text-[#F8F6F1] tabular-nums">
                      ₹{(stats?.collectedPaymentRevenue || 0).toLocaleString('en-IN')}
                    </div>
                    <p className="mt-1 text-[11px] text-[#64748B] dark:text-[#82978A]">Completed payment records only</p>
                  </Card>

                  <Card className="p-5 bg-white dark:bg-[#141F30] border-[#E6E8EB] dark:border-[#1E2B40]">
                    <div className="flex items-center justify-between text-[#64748B] dark:text-[#82978A] mb-2">
                      <span className="text-xs font-bold uppercase tracking-wider">Hold-to-Booking Rate</span>
                      <Percent className="w-4 h-4 text-[#25845A]" />
                    </div>
                    <div className="text-2xl font-heading font-extrabold text-[#17243A] dark:text-[#F8F6F1] tabular-nums">
                      {analyticsData?.conversion?.holdToBookingConversionRate ?? 0}%
                    </div>
                    <p className="mt-1 text-[11px] text-[#64748B] dark:text-[#82978A]">Based on real booking records</p>
                  </Card>

                  <Card className="p-5 bg-white dark:bg-[#141F30] border-[#E6E8EB] dark:border-[#1E2B40]">
                    <div className="flex items-center justify-between text-[#64748B] dark:text-[#82978A] mb-2">
                      <span className="text-xs font-bold uppercase tracking-wider">Moderation SLA</span>
                      <Activity className="w-4 h-4 text-[#233B5D] dark:text-[#E9A23B]" />
                    </div>
                    <div className="text-2xl font-heading font-extrabold text-[#17243A] dark:text-[#F8F6F1] tabular-nums">
                      {analyticsData?.moderationSLA?.averageResolutionHours ?? 0}h
                    </div>
                    <p className="mt-1 text-[11px] text-[#64748B] dark:text-[#82978A]">Average flag resolution time</p>
                  </Card>
                </div>

                <Card className="p-6 bg-white dark:bg-[#141F30] border-[#E6E8EB] dark:border-[#1E2B40]">
                  <h3 className="font-heading font-bold text-sm text-[#17243A] dark:text-[#F8F6F1] mb-4">
                    Real Locality Demand Breakdown
                  </h3>
                  {analyticsData?.localityDemand?.length ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                      {analyticsData.localityDemand.map((item: any) => (
                        <div key={item.locality} className="p-4 rounded-2xl bg-[#F8F6F1] dark:bg-[#0E1624] border border-[#E6E8EB] dark:border-[#1E2B40]">
                          <div className="font-bold text-[#17243A] dark:text-[#F8F6F1] text-xs">{item.locality}</div>
                          <div className="text-lg font-heading font-extrabold text-[#17243A] dark:text-[#E9A23B] mt-1 tabular-nums">
                            ₹{(item.revenue || 0).toLocaleString('en-IN')}
                          </div>
                          <div className="text-[11px] text-[#64748B] dark:text-[#82978A] mt-1 tabular-nums">
                            {item.bookingCount} bookings ({item.percentageShare}%)
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-[#64748B]">No locality demand data recorded yet.</p>
                  )}
                </Card>
              </>
            )}
          </div>
        )}
      </main>

      {/* Provider Details Modal */}
      <Modal
        isOpen={!!selectedProviderDetail}
        onClose={() => setSelectedProviderDetail(null)}
        title={selectedProviderDetail?.businessName || 'Provider Details'}
      >
        {selectedProviderDetail && (
          <div className="space-y-3 text-xs text-[#475569] dark:text-[#CBD5E1]">
            <div>
              <strong className="text-[#17243A] dark:text-[#F8F6F1]">Owner:</strong> {selectedProviderDetail.user?.name} ({selectedProviderDetail.user?.email})
            </div>
            <div>
              <strong className="text-[#17243A] dark:text-[#F8F6F1]">Phone:</strong> {selectedProviderDetail.user?.phone || 'Not provided'}
            </div>
            <div>
              <strong className="text-[#17243A] dark:text-[#F8F6F1]">Address:</strong> {selectedProviderDetail.address}, {selectedProviderDetail.city} {selectedProviderDetail.postalCode}
            </div>
            <div>
              <strong className="text-[#17243A] dark:text-[#F8F6F1]">Bio:</strong> {selectedProviderDetail.bio}
            </div>
            <div className="pt-2 border-t border-[#E6E8EB] dark:border-[#1E2B40]">
              <strong className="block mb-1.5 text-[#17243A] dark:text-[#F8F6F1]">Services ({selectedProviderDetail.services?.length || 0}):</strong>
              {selectedProviderDetail.services?.length ? (
                <ul className="space-y-1">
                  {selectedProviderDetail.services.map((s: any) => (
                    <li key={s.id} className="flex justify-between">
                      <span>{s.title} ({s.durationMinutes} mins)</span>
                      <span className="font-bold text-[#17243A] dark:text-[#E9A23B] tabular-nums">₹{s.price}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <span className="text-[#64748B]">No services listed yet.</span>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Reject / Revoke Provider Modal */}
      <Modal
        isOpen={!!rejectTargetProvider}
        onClose={() => {
          setRejectTargetProvider(null);
          setRejectionReason('');
        }}
        title="Reject / Revoke Provider Verification"
      >
        {rejectTargetProvider && (
          <div className="space-y-4 text-xs">
            <p className="text-[#64748B] dark:text-[#82978A]">
              Revoking verification for <strong className="text-[#17243A] dark:text-[#F8F6F1]">{rejectTargetProvider.businessName}</strong> hides them from public search without deleting their account or bookings.
            </p>
            <textarea
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Reason for rejection or revocation (recorded in Audit Log)..."
              rows={3}
              className="w-full rounded-xl border border-[#E6E8EB] dark:border-[#1E2B40] bg-[#F8F6F1] dark:bg-[#0E1624] p-3 text-xs text-[#17243A] dark:text-[#F8F6F1]"
            />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setRejectTargetProvider(null)}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                size="sm"
                disabled={togglingProviderId === rejectTargetProvider.id}
                onClick={() => handleToggleVerification(rejectTargetProvider.id, false, rejectionReason.trim() || undefined)}
              >
                Confirm Rejection
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Customer History Modal */}
      <Modal
        isOpen={!!selectedCustomerDetail}
        onClose={() => setSelectedCustomerDetail(null)}
        title={`Booking History: ${selectedCustomerDetail?.name || ''}`}
      >
        {selectedCustomerDetail && (
          <div className="space-y-3 text-xs">
            <div className="text-[#64748B] dark:text-[#82978A]">
              {selectedCustomerDetail.email} &bull; Total bookings: {selectedCustomerDetail.bookingsCount}
            </div>
            {selectedCustomerDetail.recentBookings?.length ? (
              <div className="space-y-2">
                {selectedCustomerDetail.recentBookings.map((b: any) => (
                  <div key={b.id} className="p-3 rounded-xl bg-[#F8F6F1] dark:bg-[#0E1624] border border-[#E6E8EB] dark:border-[#1E2B40] flex justify-between">
                    <div>
                      <div className="font-mono font-bold text-[#9A5E08] dark:text-[#E9A23B]">{b.bookingNumber}</div>
                      <div className="font-semibold text-[#17243A] dark:text-[#F8F6F1]">{b.serviceTitle}</div>
                      <div className="text-[11px] text-[#64748B] dark:text-[#82978A]">
                        {b.providerName} &bull; {formatIstDateTime(b.startTs)}
                      </div>
                    </div>
                    <div className="text-right tabular-nums">
                      <div className="font-bold text-[#17243A] dark:text-[#F8F6F1]">₹{b.totalAmount}</div>
                      <Badge variant="default" size="sm">{b.status}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[#64748B]">No bookings recorded for this customer.</p>
            )}
          </div>
        )}
      </Modal>

      {/* Booking Details Modal (Read-Only) */}
      <Modal
        isOpen={!!selectedBookingDetail}
        onClose={() => setSelectedBookingDetail(null)}
        title={`Booking #${selectedBookingDetail?.bookingNumber || ''}`}
      >
        {selectedBookingDetail && (
          <div className="space-y-2.5 text-xs text-[#475569] dark:text-[#CBD5E1]">
            <div><strong className="text-[#17243A] dark:text-[#F8F6F1]">Status:</strong> {selectedBookingDetail.status}</div>
            <div><strong className="text-[#17243A] dark:text-[#F8F6F1]">Service:</strong> {selectedBookingDetail.service?.title} (₹{selectedBookingDetail.totalAmount})</div>
            <div><strong className="text-[#17243A] dark:text-[#F8F6F1]">Scheduled (IST):</strong> {formatIstDateTime(selectedBookingDetail.startTs)}</div>
            <div><strong className="text-[#17243A] dark:text-[#F8F6F1]">Customer:</strong> {selectedBookingDetail.customer?.name} ({selectedBookingDetail.customer?.email})</div>
            <div><strong className="text-[#17243A] dark:text-[#F8F6F1]">Provider:</strong> {selectedBookingDetail.provider?.businessName}</div>
            <div><strong className="text-[#17243A] dark:text-[#F8F6F1]">Address:</strong> {selectedBookingDetail.customerAddress}</div>
            {selectedBookingDetail.notes && <div><strong className="text-[#17243A] dark:text-[#F8F6F1]">Notes:</strong> {selectedBookingDetail.notes}</div>}
            {(selectedBookingDetail.status === 'cancelled' || selectedBookingDetail.cancellationReason) && (
              <div className="p-2.5 rounded-xl bg-[#C94C4C]/10 border border-[#C94C4C]/30 text-[#C94C4C] space-y-0.5">
                {formatCancellationActorLabel(selectedBookingDetail.cancelledByRole) && (
                  <div>
                    <strong>Actor:</strong> {formatCancellationActorLabel(selectedBookingDetail.cancelledByRole)}
                    {selectedBookingDetail.cancelledByName
                      ? ` (${selectedBookingDetail.cancelledByName})`
                      : ''}
                  </div>
                )}
                {selectedBookingDetail.cancellationReason && (
                  <div>
                    <strong>Cancellation Reason:</strong> {selectedBookingDetail.cancellationReason}
                  </div>
                )}
              </div>
            )}
            <div>
              <strong className="text-[#17243A] dark:text-[#F8F6F1]">Payment:</strong>{' '}
              {selectedBookingDetail.payment
                ? `${selectedBookingDetail.payment.status} (₹${selectedBookingDetail.payment.amount})`
                : 'No payment record'}
            </div>
          </div>
        )}
      </Modal>

      {/* Footer */}
      <Footer />
    </div>
  );
}

