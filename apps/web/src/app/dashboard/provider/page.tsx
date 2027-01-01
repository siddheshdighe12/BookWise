'use client';

import * as React from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Calendar,
  Clock,
  Plus,
  Trash2,
  Edit2,
  CheckCircle2,
  AlertCircle,
  Save,
  Sliders,
  ChevronLeft,
  Briefcase,
  MapPin,
  Eye,
  Sparkles,
  ToggleLeft,
  ToggleRight,
  ShieldAlert,
  BarChart3,
  TrendingUp,
  DollarSign,
  Users,
  Percent,
  Star,
  Award,
  FileText,
  ArrowUpRight,
  RefreshCw,
  MessageSquare,
  XCircle,
  Play,
  Upload,
} from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { Tabs } from '@/components/ui/tabs';
import { ThemeToggle } from '@/components/theme-toggle';
import { NotificationBell } from '@/components/notifications/notification-bell';
import { Footer } from '@/components/layout/footer';
import { useAuthStore } from '@/stores/authStore';
import { ApiClient } from '@/lib/api';
import { SlotPicker } from '@/components/availability/slot-picker';
import { formatIstDate, formatIstTimeRange, getIstDateString } from '@/lib/dateTime';
import { formatCancellationSummary } from '@/lib/cancellationDisplay';
import { CITY_CONFIG } from '@bookwise/shared';

interface ProviderServiceItem {
  id: string;
  title: string;
  description?: string;
  price: number;
  durationMinutes: number;
  isActive: boolean;
}

interface ProviderAvailabilityRuleItem {
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  slotDurationMinutes: number;
  isActive: boolean;
}

interface ProviderDashboardProfile {
  id: string;
  businessName: string;
  avatarUrl?: string | null;
  bio: string;
  hourlyRate: number;
  address: string;
  city?: string;
  state?: string;
  postalCode?: string;
  serviceRadiusKm: number;
  ratingAverage: number;
  ratingCount: number;
  bayesianRating?: number;
  isVerified: boolean;
  category?: {
    id: string;
    name: string;
    slug: string;
    icon?: string;
  };
  services: ProviderServiceItem[];
  availabilityRules: ProviderAvailabilityRuleItem[];
}

const DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];

interface ProviderBooking {
  id: string;
  bookingNumber: string;
  status: 'pending' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'expired';
  startTs: string;
  endTs: string;
  totalAmount: number | string;
  customerAddress: string;
  notes?: string | null;
  cancellationReason?: string | null;
  cancelledByRole?: 'CUSTOMER' | 'PROVIDER' | 'ADMIN' | null;
  cancelledByName?: string | null;
  service: { id: string; title: string; durationMinutes: number; price: number | string };
  customer?: { id: string; name: string; phone?: string | null; email?: string };
  payment?: { status: string; amount?: number | string } | null;
}

export default function ProviderDashboardPage() {
  const { user, isAuthenticated, isLoading: isAuthLoading, checkSession } = useAuthStore();
  const [activeTab, setActiveTab] = React.useState<'bookings' | 'profile' | 'services' | 'availability' | 'preview' | 'analytics'>('bookings');

  // Currently managed provider loaded from real backend API
  const [currentProvider, setCurrentProvider] = React.useState<ProviderDashboardProfile | null>(null);
  const [isLoadingProvider, setIsLoadingProvider] = React.useState<boolean>(true);
  const [profileError, setProfileError] = React.useState<string | null>(null);

  const [saveSuccessMessage, setSaveSuccessMessage] = React.useState<string | null>(null);
  const [saveErrorMessage, setSaveErrorMessage] = React.useState<string | null>(null);
  const [analyticsData, setAnalyticsData] = React.useState<any>(null);
  const [loadingAnalytics, setLoadingAnalytics] = React.useState<boolean>(false);
  const [analyticsError, setAnalyticsError] = React.useState<string | null>(null);

  // Provider Bookings State
  const [providerBookings, setProviderBookings] = React.useState<ProviderBooking[]>([]);
  const [loadingBookings, setLoadingBookings] = React.useState<boolean>(false);
  const [bookingsError, setBookingsError] = React.useState<string | null>(null);
  const [actionBookingId, setActionBookingId] = React.useState<string | null>(null);
  const [rejectModalOpen, setRejectModalOpen] = React.useState<boolean>(false);
  const [rejectTargetBooking, setRejectTargetBooking] = React.useState<ProviderBooking | null>(null);
  const [rejectReason, setRejectReason] = React.useState<string>('');
  const [rejectError, setRejectError] = React.useState<string | null>(null);

  // Submission guards
  const [isSavingProfile, setIsSavingProfile] = React.useState<boolean>(false);
  const [isSavingService, setIsSavingService] = React.useState<boolean>(false);
  const [isSavingSchedule, setIsSavingSchedule] = React.useState<boolean>(false);
  const [isSavingException, setIsSavingException] = React.useState<boolean>(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = React.useState<boolean>(false);
  const [photoPreviewUrl, setPhotoPreviewUrl] = React.useState<string | null>(null);
  const [photoError, setPhotoError] = React.useState<string | null>(null);

  // Service Modal State
  const [isServiceModalOpen, setIsServiceModalOpen] = React.useState<boolean>(false);
  const [editingServiceId, setEditingServiceId] = React.useState<string | null>(null);
  const [serviceForm, setServiceForm] = React.useState({
    title: '',
    description: '',
    price: 499,
    durationMinutes: 60,
  });

  // Exception Modal State (real database exceptions only)
  const [isExceptionModalOpen, setIsExceptionModalOpen] = React.useState<boolean>(false);
  const [exceptionForm, setExceptionForm] = React.useState({
    date: getIstDateString(),
    isAvailable: false,
    reason: 'Planned Day Off / Holiday',
  });
  const [exceptions, setExceptions] = React.useState<
    { id: string; date: string; isAvailable: boolean; reason: string }[]
  >([]);

  // Session check on mount
  React.useEffect(() => {
    checkSession();
  }, [checkSession]);

  // Load from real API for the authenticated provider
  const fetchProviderProfile = React.useCallback(async () => {
    setIsLoadingProvider(true);
    setProfileError(null);
    try {
      const res = await ApiClient.get<ProviderDashboardProfile & { availabilityExceptions?: any[] }>('/providers/me');
      if (res.success && res.data) {
        setCurrentProvider({
          ...res.data,
          services: res.data.services || [],
          availabilityRules: res.data.availabilityRules || [],
          category: res.data.category || { id: '', name: 'Home Services', slug: 'home-services', icon: 'Briefcase' },
          city: res.data.city || CITY_CONFIG.name,
          state: res.data.state || CITY_CONFIG.state,
        });
        setExceptions(
          (res.data.availabilityExceptions || []).map((exc: any) => ({
            id: exc.id,
            date: exc.date,
            isAvailable: exc.isAvailable,
            reason: exc.reason || 'Unavailable',
          }))
        );
      } else {
        setProfileError(res.error?.message || 'Failed to load provider profile from server.');
      }
    } catch (err: any) {
      setProfileError(err?.message || 'Unable to connect to the server. Please check your network connection.');
    } finally {
      setIsLoadingProvider(false);
    }
  }, []);

  const fetchProviderBookings = React.useCallback(async () => {
    setLoadingBookings(true);
    setBookingsError(null);
    try {
      const res = await ApiClient.get<ProviderBooking[]>('/bookings/my');
      if (res.success && Array.isArray(res.data)) {
        setProviderBookings(res.data);
      } else {
        setProviderBookings([]);
        setBookingsError(res.error?.message || 'Unable to load incoming bookings.');
      }
    } catch {
      setProviderBookings([]);
      setBookingsError('Unable to reach booking service. Please try again.');
    } finally {
      setLoadingBookings(false);
    }
  }, []);

  const loadAnalytics = React.useCallback(async () => {
    setLoadingAnalytics(true);
    setAnalyticsError(null);
    try {
      const res = await ApiClient.get<any>('/providers/me/analytics');
      if (res.success && res.data) {
        setAnalyticsData(res.data);
      } else {
        setAnalyticsError(res.error?.message || 'Unable to load analytics.');
      }
    } catch {
      setAnalyticsError('Unable to reach analytics service.');
    } finally {
      setLoadingAnalytics(false);
    }
  }, []);

  React.useEffect(() => {
    if (!isAuthLoading) {
      if (isAuthenticated && user?.role === 'PROVIDER') {
        fetchProviderProfile();
        fetchProviderBookings();
        loadAnalytics();
      } else {
        setIsLoadingProvider(false);
      }
    }
  }, [isAuthLoading, isAuthenticated, user, fetchProviderProfile, fetchProviderBookings, loadAnalytics]);

  const triggerToast = (msg: string) => {
    setSaveErrorMessage(null);
    setSaveSuccessMessage(msg);
    setTimeout(() => setSaveSuccessMessage(null), 3500);
  };

  const triggerError = (msg: string) => {
    setSaveSuccessMessage(null);
    setSaveErrorMessage(msg);
    setTimeout(() => setSaveErrorMessage(null), 4500);
  };

  const handleBookingTransition = async (bookingId: string, action: 'accept' | 'start' | 'complete') => {
    if (actionBookingId) return;
    setActionBookingId(bookingId);
    try {
      const res = await ApiClient.post(`/bookings/${bookingId}/${action}`, {});
      if (res.success) {
        const label =
          action === 'accept' ? 'Booking accepted!' : action === 'start' ? 'Service marked in progress!' : 'Booking marked completed!';
        triggerToast(label);
        await Promise.all([fetchProviderBookings(), loadAnalytics()]);
      } else {
        triggerError(res.error?.message || `Unable to ${action} booking.`);
      }
    } catch {
      triggerError(`Unable to ${action} booking. Please try again.`);
    } finally {
      setActionBookingId(null);
    }
  };

  const handleRejectBooking = async () => {
    if (!rejectTargetBooking || actionBookingId) return;
    const trimmed = rejectReason.trim();
    if (trimmed.length < 5) {
      setRejectError('Please provide a reason (at least 5 characters).');
      return;
    }
    setActionBookingId(rejectTargetBooking.id);
    setRejectError(null);
    try {
      const res = await ApiClient.post(`/bookings/${rejectTargetBooking.id}/cancel`, {
        reason: trimmed,
      });
      if (res.success) {
        triggerToast('Booking cancelled and customer notified.');
        setRejectModalOpen(false);
        setRejectReason('');
        setRejectTargetBooking(null);
        await Promise.all([fetchProviderBookings(), loadAnalytics()]);
      } else {
        setRejectError(res.error?.message || 'Unable to reject booking.');
      }
    } catch {
      setRejectError('Unable to reach booking service. Please try again.');
    } finally {
      setActionBookingId(null);
    }
  };

  // Business Photo Upload & Removal
  const handleSelectBusinessPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentProvider || isUploadingPhoto) return;

    setPhotoError(null);

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setPhotoError('Please select a JPEG, PNG, or WebP image file.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setPhotoError('Image must be 5 MB or smaller.');
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        setPhotoError('Unable to read the selected image.');
        return;
      }

      setPhotoPreviewUrl(dataUrl);
      setIsUploadingPhoto(true);
      try {
        const res = await ApiClient.post<{ avatarUrl: string }>('/providers/me/photo', {
          dataUrl,
        });
        if (res.success && res.data?.avatarUrl) {
          setCurrentProvider((prev) =>
            prev ? ({ ...prev, avatarUrl: res.data!.avatarUrl } as any) : null
          );
          setPhotoPreviewUrl(null);
          triggerToast('Business photo uploaded successfully!');
        } else {
          setPhotoPreviewUrl(null);
          setPhotoError(res.error?.message || 'Failed to upload business photo.');
        }
      } catch {
        setPhotoPreviewUrl(null);
        setPhotoError('Unable to reach image upload service. Please try again.');
      } finally {
        setIsUploadingPhoto(false);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleRemoveBusinessPhoto = async () => {
    if (!currentProvider || isUploadingPhoto) return;
    setIsUploadingPhoto(true);
    setPhotoError(null);
    try {
      const res = await ApiClient.delete('/providers/me/photo');
      if (res.success) {
        setCurrentProvider((prev) => (prev ? ({ ...prev, avatarUrl: null } as any) : null));
        setPhotoPreviewUrl(null);
        triggerToast('Business photo removed.');
      } else {
        setPhotoError(res.error?.message || 'Failed to remove business photo.');
      }
    } catch {
      setPhotoError('Unable to remove business photo. Please try again.');
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  // Profile Save
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentProvider || isSavingProfile) return;
    setIsSavingProfile(true);
    try {
      const res = await ApiClient.put<any>('/providers/me', {
        businessName: currentProvider.businessName,
        bio: currentProvider.bio,
        address: currentProvider.address,
        postalCode: currentProvider.postalCode,
        hourlyRate: Number(currentProvider.hourlyRate),
        serviceRadiusKm: Number(currentProvider.serviceRadiusKm),
      });
      if (res.success && res.data && typeof res.data === 'object') {
        setCurrentProvider((prev) => (prev ? { ...prev, ...res.data } : null));
        triggerToast('Provider profile changes saved successfully!');
      } else {
        triggerError(res.error?.message || 'Failed to save provider profile.');
      }
    } catch {
      triggerError('Unable to save profile. Please try again.');
    } finally {
      setIsSavingProfile(false);
    }
  };

  // Service CRUD
  const handleOpenAddService = () => {
    setEditingServiceId(null);
    setServiceForm({ title: '', description: '', price: 499, durationMinutes: 60 });
    setIsServiceModalOpen(true);
  };

  const handleOpenEditService = (service: any) => {
    setEditingServiceId(service.id);
    setServiceForm({
      title: service.title,
      description: service.description,
      price: service.price,
      durationMinutes: service.durationMinutes,
    });
    setIsServiceModalOpen(true);
  };

  const handleSaveService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentProvider || isSavingService) return;
    if (serviceForm.price <= 0 || serviceForm.durationMinutes < 15) {
      triggerError('Please enter a valid positive INR price and duration (>= 15 mins).');
      return;
    }

    setIsSavingService(true);
    try {
      if (editingServiceId) {
        const res = await ApiClient.put<any>(`/providers/services/${editingServiceId}`, {
          title: serviceForm.title,
          description: serviceForm.description,
          price: Number(serviceForm.price),
          durationMinutes: Number(serviceForm.durationMinutes),
        });
        if (res.success && res.data && typeof res.data === 'object') {
          const updatedServices = (currentProvider.services || []).map((s) =>
            s.id === editingServiceId ? { ...s, ...res.data } : s
          );
          setCurrentProvider({ ...currentProvider, services: updatedServices });
          setIsServiceModalOpen(false);
          triggerToast('Service package updated!');
        } else {
          triggerError(res.error?.message || 'Failed to update service package.');
        }
      } else {
        const res = await ApiClient.post<any>('/providers/services', {
          title: serviceForm.title,
          description: serviceForm.description,
          price: Number(serviceForm.price),
          durationMinutes: Number(serviceForm.durationMinutes),
        });
        if (res.success && res.data) {
          setCurrentProvider({
            ...currentProvider,
            services: [res.data as any, ...(currentProvider.services || [])],
          });
          setIsServiceModalOpen(false);
          triggerToast('New service package added!');
        } else {
          triggerError(res.error?.message || 'Failed to create service package.');
        }
      }
    } catch {
      triggerError('Unable to save service package. Please try again.');
    } finally {
      setIsSavingService(false);
    }
  };

  const handleDeleteService = async (serviceId: string) => {
    if (!currentProvider) return;
    try {
      const res = await ApiClient.delete<any>(`/providers/services/${serviceId}`);
      if (!res.success) {
        triggerError(res.error?.message || 'Failed to delete service.');
        return;
      }
      if (res.data?.service) {
        // Soft deactivated because historical bookings exist
        const updatedServices = (currentProvider.services || []).map((s) =>
          s.id === serviceId ? { ...s, isActive: false } : s
        );
        setCurrentProvider({ ...currentProvider, services: updatedServices });
        triggerToast('Service has historical bookings and was deactivated safely.');
      } else {
        const updatedServices = (currentProvider.services || []).filter((s) => s.id !== serviceId);
        setCurrentProvider({ ...currentProvider, services: updatedServices });
        triggerToast('Service package deleted.');
      }
    } catch {
      triggerError('Unable to delete service. Please try again.');
    }
  };

  const handleToggleServiceActive = async (serviceId: string) => {
    if (!currentProvider) return;
    const target = (currentProvider.services || []).find((s) => s.id === serviceId);
    const updatedActive = target ? !target.isActive : true;

    try {
      const res = await ApiClient.put(`/providers/services/${serviceId}`, {
        isActive: updatedActive,
      });
      if (!res.success) {
        triggerError(res.error?.message || 'Failed to update service status.');
        return;
      }
      const updatedServices = (currentProvider.services || []).map((s) =>
        s.id === serviceId ? { ...s, isActive: updatedActive } : s
      );
      setCurrentProvider({ ...currentProvider, services: updatedServices });
      triggerToast('Service visibility updated.');
    } catch {
      triggerError('Unable to update service visibility.');
    }
  };

  // Availability Schedule Rule Toggles
  const handleToggleDay = (day: string) => {
    if (!currentProvider) return;
    const existing = (currentProvider.availabilityRules || []).find((r) => r.dayOfWeek === day);
    let updatedRules = [...(currentProvider.availabilityRules || [])];

    if (existing) {
      updatedRules = updatedRules.map((r) =>
        r.dayOfWeek === day ? { ...r, isActive: !r.isActive } : r
      );
    } else {
      updatedRules.push({
        dayOfWeek: day,
        startTime: '09:00',
        endTime: '18:00',
        slotDurationMinutes: 60,
        isActive: true,
      });
    }
    setCurrentProvider({ ...currentProvider, availabilityRules: updatedRules });
  };

  const handleUpdateTime = (day: string, field: 'startTime' | 'endTime', value: string) => {
    if (!currentProvider) return;
    const updatedRules = (currentProvider.availabilityRules || []).map((r) =>
      r.dayOfWeek === day ? { ...r, [field]: value } : r
    );
    setCurrentProvider({ ...currentProvider, availabilityRules: updatedRules });
  };

  const handleSaveSchedule = async () => {
    if (!currentProvider || isSavingSchedule) return;
    setIsSavingSchedule(true);
    try {
      const res = await ApiClient.put('/providers/me/availability/rules', {
        rules: currentProvider.availabilityRules,
      });
      if (res.success) {
        triggerToast('Weekly availability schedule updated!');
      } else {
        triggerError(res.error?.message || 'Failed to save availability schedule.');
      }
    } catch {
      triggerError('Unable to save availability schedule. Please try again.');
    } finally {
      setIsSavingSchedule(false);
    }
  };

  // Add Exception (Real DB Persistence)
  const handleAddException = async () => {
    if (isSavingException) return;
    setIsSavingException(true);
    try {
      const res = await ApiClient.post<any>('/providers/me/availability/exceptions', {
        date: exceptionForm.date,
        isAvailable: exceptionForm.isAvailable,
        reason: exceptionForm.reason.trim() || 'Blocked Date',
      });
      if (res.success && res.data) {
        const saved = {
          id: res.data.id,
          date: res.data.date,
          isAvailable: res.data.isAvailable,
          reason: res.data.reason || exceptionForm.reason,
        };
        setExceptions((prev) => [saved, ...prev.filter((e) => e.date !== saved.date)]);
        setIsExceptionModalOpen(false);
        triggerToast('Date exception saved!');
      } else {
        triggerError(res.error?.message || 'Failed to save date exception.');
      }
    } catch {
      triggerError('Unable to save date exception. Please try again.');
    } finally {
      setIsSavingException(false);
    }
  };

  const handleDeleteException = async (id: string) => {
    try {
      const res = await ApiClient.delete(`/providers/me/availability/exceptions/${id}`);
      if (!res.success) {
        triggerError(res.error?.message || 'Failed to delete date exception.');
        return;
      }
      setExceptions((prev) => prev.filter((e) => e.id !== id));
      triggerToast('Date exception removed.');
    } catch {
      triggerError('Unable to remove date exception.');
    }
  };

  if (isAuthLoading || isLoadingProvider) {
    return (
      <div className="min-h-screen bg-[#F8F6F1] dark:bg-[#0E1624] flex flex-col justify-between">
        <header className="sticky top-0 z-50 bg-white/95 dark:bg-[#0E1624]/95 backdrop-blur-md border-b border-[#E6E8EB] dark:border-[#1E2B40]">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <Link href="/" className="flex items-center gap-1.5 text-[#64748B] hover:text-[#17243A] dark:text-[#82978A] dark:hover:text-[#F8F6F1] transition-colors shrink-0">
                <ChevronLeft className="w-5 h-5" />
                <span className="text-xs font-semibold hidden sm:inline">Home</span>
              </Link>
              <Logo size="sm" className="shrink-0" />
              <Badge variant="brand" size="sm" className="hidden sm:inline-flex shrink-0">
                Provider Hub
              </Badge>
            </div>
            <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
              <NotificationBell />
              <ThemeToggle />
            </div>
          </div>
        </header>
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
          <div className="w-10 h-10 border-4 border-[#17243A] dark:border-[#E9A23B] border-t-transparent rounded-full animate-spin mb-4" />
          <p className="text-sm font-semibold text-[#17243A] dark:text-[#F8F6F1]">Loading Provider Hub...</p>
          <p className="text-xs text-[#64748B] dark:text-[#82978A] mt-1">Retrieving verified business profile and services</p>
        </div>
        <Footer />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#F8F6F1] dark:bg-[#0E1624] flex flex-col justify-between">
        <header className="sticky top-0 z-50 bg-white/95 dark:bg-[#0E1624]/95 backdrop-blur-md border-b border-[#E6E8EB] dark:border-[#1E2B40]">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <Link href="/" className="flex items-center gap-1.5 text-[#64748B] hover:text-[#17243A] dark:text-[#82978A] dark:hover:text-[#F8F6F1] transition-colors shrink-0">
                <ChevronLeft className="w-5 h-5" />
                <span className="text-xs font-semibold hidden sm:inline">Home</span>
              </Link>
              <Logo size="sm" className="shrink-0" />
              <Badge variant="brand" size="sm" className="hidden sm:inline-flex shrink-0">
                Provider Hub
              </Badge>
            </div>
            <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
              <ThemeToggle />
            </div>
          </div>
        </header>
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto">
          <div className="w-12 h-12 rounded-2xl bg-[#E9A23B]/15 text-[#9A5E08] dark:text-[#E9A23B] flex items-center justify-center mb-4">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-heading font-bold text-[#17243A] dark:text-[#F8F6F1]">Authentication Required</h2>
          <p className="text-xs text-[#64748B] dark:text-[#82978A] mt-2 mb-6">
            Please log in with your registered service provider account to access your business console.
          </p>
          <Link href="/auth/login?redirect=/dashboard/provider">
            <Button variant="amber" size="md">
              Log In to Provider Hub
            </Button>
          </Link>
        </div>
        <Footer />
      </div>
    );
  }

  if (user?.role !== 'PROVIDER') {
    return (
      <div className="min-h-screen bg-[#F8F6F1] dark:bg-[#0E1624] flex flex-col justify-between">
        <header className="sticky top-0 z-50 bg-white/95 dark:bg-[#0E1624]/95 backdrop-blur-md border-b border-[#E6E8EB] dark:border-[#1E2B40]">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <Link href="/" className="flex items-center gap-1.5 text-[#64748B] hover:text-[#17243A] dark:text-[#82978A] dark:hover:text-[#F8F6F1] transition-colors shrink-0">
                <ChevronLeft className="w-5 h-5" />
                <span className="text-xs font-semibold hidden sm:inline">Home</span>
              </Link>
              <Logo size="sm" className="shrink-0" />
              <Badge variant="brand" size="sm" className="hidden sm:inline-flex shrink-0">
                Provider Hub
              </Badge>
            </div>
            <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
              <NotificationBell />
              <ThemeToggle />
            </div>
          </div>
        </header>
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto">
          <div className="w-12 h-12 rounded-2xl bg-[#17243A]/10 dark:bg-white/10 text-[#17243A] dark:text-[#E9A23B] flex items-center justify-center mb-4">
            <Briefcase className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-heading font-bold text-[#17243A] dark:text-[#F8F6F1]">Provider Onboarding Required</h2>
          <p className="text-xs text-[#64748B] dark:text-[#82978A] mt-2 mb-6">
            You are signed in as <strong className="text-[#17243A] dark:text-[#F8F6F1]">{user?.email}</strong> (Customer). To offer your professional services on BookWise, complete provider registration.
          </p>
          <Link href="/provider/onboarding">
            <Button variant="amber" size="md">
              Complete Provider Onboarding
            </Button>
          </Link>
        </div>
        <Footer />
      </div>
    );
  }

  if (!currentProvider) {
    return (
      <div className="min-h-screen bg-[#F8F6F1] dark:bg-[#0E1624] flex flex-col justify-between">
        <header className="sticky top-0 z-50 bg-white/95 dark:bg-[#0E1624]/95 backdrop-blur-md border-b border-[#E6E8EB] dark:border-[#1E2B40]">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <Link href="/" className="flex items-center gap-1.5 text-[#64748B] hover:text-[#17243A] dark:text-[#82978A] dark:hover:text-[#F8F6F1] transition-colors shrink-0">
                <ChevronLeft className="w-5 h-5" />
                <span className="text-xs font-semibold hidden sm:inline">Home</span>
              </Link>
              <Logo size="sm" className="shrink-0" />
              <Badge variant="brand" size="sm" className="hidden sm:inline-flex shrink-0">
                Provider Hub
              </Badge>
            </div>
            <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
              <NotificationBell />
              <ThemeToggle />
            </div>
          </div>
        </header>
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto">
          <div className="w-12 h-12 rounded-2xl bg-[#C94C4C]/15 text-[#C94C4C] flex items-center justify-center mb-4">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-heading font-bold text-[#17243A] dark:text-[#F8F6F1]">Unable to Load Provider Profile</h2>
          <p className="text-xs text-[#64748B] dark:text-[#82978A] mt-2 mb-6">
            {profileError || 'No provider profile record found for this account. If you just registered, please complete onboarding.'}
          </p>
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" onClick={() => fetchProviderProfile()}>
              Retry
            </Button>
            <Link href="/provider/onboarding">
              <Button variant="amber" size="sm">
                Go to Onboarding
              </Button>
            </Link>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F6F1] dark:bg-[#0E1624] flex flex-col justify-between overflow-x-clip">
      {/* Top Navigation */}
      <header className="sticky top-0 z-50 bg-white/95 dark:bg-[#0E1624]/95 backdrop-blur-md border-b border-[#E6E8EB] dark:border-[#1E2B40]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Link href="/" className="flex items-center gap-1.5 text-[#64748B] hover:text-[#17243A] dark:text-[#82978A] dark:hover:text-[#F8F6F1] transition-colors shrink-0">
              <ChevronLeft className="w-5 h-5" />
              <span className="text-xs font-semibold hidden sm:inline">Home</span>
            </Link>
            <Logo size="sm" className="shrink-0" />
            <Badge variant="brand" size="sm" className="hidden sm:inline-flex shrink-0">
              Provider Hub
            </Badge>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <Link href={`/providers/${currentProvider.id}`} target="_blank" className="hidden sm:inline-flex">
              <Button variant="outline" size="sm" leftIcon={<Eye className="w-3.5 h-3.5" />}>
                View Public Page
              </Button>
            </Link>
            <Link
              href={`/providers/${currentProvider.id}`}
              target="_blank"
              aria-label="View public provider page"
              className="sm:hidden inline-flex items-center justify-center w-9 h-9 min-[375px]:w-10 min-[375px]:h-10 rounded-xl border border-[#E6E8EB] dark:border-[#1E2B40] text-[#64748B] dark:text-[#82978A] hover:bg-[#F8F6F1] dark:hover:bg-[#141F30] shrink-0"
            >
              <Eye className="w-4 h-4" />
            </Link>

            <NotificationBell />
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 sm:pb-10 flex-1 w-full">
        {/* Toast alert */}
        <AnimatePresence>
          {saveSuccessMessage && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="fixed top-20 inset-x-4 sm:inset-x-auto sm:right-6 z-50 p-3.5 sm:p-4 rounded-2xl bg-[#25845A] text-white shadow-elevation-2 flex items-center gap-2.5 text-xs font-bold max-w-sm sm:max-w-md"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{saveSuccessMessage}</span>
            </motion.div>
          )}
          {saveErrorMessage && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="fixed top-20 right-6 z-50 p-4 rounded-2xl bg-[#C94C4C] text-white shadow-elevation-2 flex items-center gap-2.5 text-xs font-bold"
            >
              <AlertCircle className="w-4 h-4" />
              <span>{saveErrorMessage}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Verification Status Notice */}
        {!currentProvider.isVerified && (
          <div className="mb-6 p-4 rounded-2xl bg-[#E9A23B]/15 border border-[#E9A23B]/40 flex items-start gap-3 text-[#9A5E08] dark:text-[#E9A23B] text-xs sm:text-sm">
            <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Provider Verification Under Review</p>
              <p className="mt-1 text-xs">
                Your business profile has been registered and is pending administrator review before appearing in public {CITY_CONFIG.name} search listings. You can configure your services, availability, and profile details below.
              </p>
            </div>
          </div>
        )}

        {/* Header summary */}
        <div className="bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#1E2B40] rounded-2xl sm:rounded-3xl p-5 sm:p-8 shadow-elevation-1 mb-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 sm:gap-4">
            <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl bg-[#17243A] dark:bg-[#E9A23B] text-[#F8F6F1] dark:text-[#17243A] flex items-center justify-center font-heading font-extrabold text-xl sm:text-2xl shadow-sm shrink-0">
              {currentProvider.businessName.charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg sm:text-2xl font-heading font-bold text-[#17243A] dark:text-[#F8F6F1]">
                  {currentProvider.businessName}
                </h1>
                <Badge variant={currentProvider.isVerified ? "success" : "warning"} size="sm">
                  {currentProvider.isVerified ? "Active & Verified" : "Verification Pending"}
                </Badge>
              </div>
              <p className="text-xs text-[#64748B] dark:text-[#82978A] mt-0.5">
                {currentProvider.category?.name || 'Home Services'} &bull; {currentProvider.address}, {currentProvider.city || CITY_CONFIG.name}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            <div className="text-right">
              <span className="text-[10px] text-[#64748B] dark:text-[#82978A]">Overall Rating</span>
              <div className="text-base font-extrabold text-[#17243A] dark:text-[#E9A23B] tabular-nums">
                {currentProvider.ratingCount > 0 && currentProvider.bayesianRating ? `${Number(currentProvider.bayesianRating).toFixed(1)} / 5.0` : 'New Provider'}
              </div>
            </div>
          </div>
        </div>

        {/* Real Provider KPIs Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-6">
          <Card className="p-4 bg-white dark:bg-[#141F30] border-[#E6E8EB] dark:border-[#1E2B40]">
            <div className="text-[11px] font-semibold text-[#64748B] dark:text-[#82978A]">Today&apos;s Bookings</div>
            <div className="text-xl font-heading font-extrabold text-[#17243A] dark:text-[#F8F6F1] mt-1 tabular-nums">
              {analyticsData?.kpis?.todayBookingsCount ?? 0}
            </div>
          </Card>
          <Card className="p-4 bg-white dark:bg-[#141F30] border-[#E6E8EB] dark:border-[#1E2B40]">
            <div className="text-[11px] font-semibold text-[#64748B] dark:text-[#82978A]">Upcoming</div>
            <div className="text-xl font-heading font-extrabold text-[#17243A] dark:text-[#F8F6F1] mt-1 tabular-nums">
              {analyticsData?.kpis?.upcomingBookingsCount ?? 0}
            </div>
          </Card>
          <Card className="p-4 bg-white dark:bg-[#141F30] border-[#E6E8EB] dark:border-[#1E2B40]">
            <div className="text-[11px] font-semibold text-[#64748B] dark:text-[#82978A]">Pending Requests</div>
            <div className="text-xl font-heading font-extrabold text-[#9A5E08] dark:text-[#E9A23B] mt-1 tabular-nums">
              {analyticsData?.kpis?.pendingBookingsCount ?? 0}
            </div>
          </Card>
          <Card className="p-4 bg-white dark:bg-[#141F30] border-[#E6E8EB] dark:border-[#1E2B40]">
            <div className="text-[11px] font-semibold text-[#64748B] dark:text-[#82978A]">Total Booking Value</div>
            <div className="text-xl font-heading font-extrabold text-[#17243A] dark:text-[#E9A23B] mt-1 tabular-nums">
              ₹{(analyticsData?.kpis?.totalBookingValue ?? 0).toLocaleString('en-IN')}
            </div>
            <div className="text-[10px] text-[#64748B] dark:text-[#82978A] mt-0.5 tabular-nums">
              Collected: ₹{(analyticsData?.kpis?.collectedPayments ?? 0).toLocaleString('en-IN')}
            </div>
          </Card>
          <Card className="p-4 bg-white dark:bg-[#141F30] border-[#E6E8EB] dark:border-[#1E2B40] col-span-2 sm:col-span-1">
            <div className="text-[11px] font-semibold text-[#64748B] dark:text-[#82978A]">Unread Messages</div>
            <div className="text-xl font-heading font-extrabold text-[#17243A] dark:text-[#F8F6F1] mt-1 tabular-nums">
              {analyticsData?.kpis?.unreadMessagesCount ?? 0}
            </div>
          </Card>
        </div>

        {/* Dashboard Tabs */}
        <div className="mb-6">
          <Tabs
            tabs={[
              { id: 'bookings', label: 'Bookings', icon: <Calendar className="w-4 h-4" /> },
              { id: 'services', label: 'Services Catalog', icon: <Briefcase className="w-4 h-4" /> },
              { id: 'availability', label: 'Working Hours & Engine', icon: <Clock className="w-4 h-4" /> },
              { id: 'analytics', label: 'Revenue & Insights', icon: <BarChart3 className="w-4 h-4" /> },
              { id: 'preview', label: 'Live Slot Simulator', icon: <Eye className="w-4 h-4" /> },
              { id: 'profile', label: 'Business Profile', icon: <Sliders className="w-4 h-4" /> },
            ]}
            activeTab={activeTab}
            onChange={(tab: any) => setActiveTab(tab)}
          />
        </div>

        {/* TAB 0: INCOMING BOOKINGS MANAGEMENT */}
        {activeTab === 'bookings' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-heading font-bold text-[#17243A] dark:text-[#F8F6F1]">
                  Incoming &amp; Active Bookings
                </h2>
                <p className="text-xs text-[#64748B] dark:text-[#82978A]">
                  Manage appointments assigned to {currentProvider.businessName} (all times in IST)
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  fetchProviderBookings();
                  loadAnalytics();
                }}
                leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                className="self-start sm:self-auto shrink-0"
              >
                Refresh
              </Button>
            </div>

            {loadingBookings ? (
              <Card className="p-8 text-center bg-white dark:bg-[#141F30] border-[#E6E8EB] dark:border-[#1E2B40]">
                <div className="w-8 h-8 border-4 border-[#17243A] dark:border-[#E9A23B] border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                <p className="text-xs text-[#64748B] dark:text-[#82978A]">Loading provider bookings...</p>
              </Card>
            ) : bookingsError ? (
              <Card className="p-8 text-center bg-white dark:bg-[#141F30] border-[#E9A23B]/50">
                <AlertCircle className="w-9 h-9 text-[#E9A23B] mx-auto mb-2" />
                <p className="text-sm font-bold text-[#17243A] dark:text-[#F8F6F1]">Unable to Load Bookings</p>
                <p className="text-xs text-[#64748B] dark:text-[#82978A] mt-1 mb-4">{bookingsError}</p>
                <Button variant="outline" size="sm" onClick={fetchProviderBookings}>
                  Retry
                </Button>
              </Card>
            ) : providerBookings.length === 0 ? (
              <Card className="p-10 text-center bg-white dark:bg-[#141F30] border-[#E6E8EB] dark:border-[#1E2B40]">
                <Calendar className="w-9 h-9 text-[#82978A] mx-auto mb-2" />
                <p className="text-sm font-bold text-[#17243A] dark:text-[#F8F6F1]">No bookings yet</p>
                <p className="text-xs text-[#64748B] dark:text-[#82978A] mt-1">
                  Customer appointments will appear here once booked.
                </p>
              </Card>
            ) : (
              <div className="space-y-4">
                {providerBookings.map((b) => {
                  const isBusy = actionBookingId === b.id;
                  const isPaid = b.payment?.status === 'completed';
                  return (
                    <Card key={b.id} className="p-5 bg-white dark:bg-[#141F30] border-[#E6E8EB] dark:border-[#1E2B40] shadow-elevation-1 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E6E8EB] dark:border-[#1E2B40]">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-xs font-bold text-[#9A5E08] dark:text-[#E9A23B]">
                              #{b.bookingNumber}
                            </span>
                            <Badge
                              variant={
                                b.status === 'confirmed'
                                  ? 'success'
                                  : b.status === 'pending'
                                  ? 'warning'
                                  : b.status === 'cancelled'
                                  ? 'destructive'
                                  : 'brand'
                              }
                              size="sm"
                            >
                              {b.status}
                            </Badge>
                          </div>
                          <h3 className="font-heading font-bold text-base text-[#17243A] dark:text-[#F8F6F1] mt-1">
                            {b.service.title}
                          </h3>
                          <p className="text-xs text-[#64748B] dark:text-[#82978A]">
                            Customer: <strong className="text-[#17243A] dark:text-[#F8F6F1]">{b.customer?.name || 'Customer'}</strong>
                            {b.customer?.phone ? ` • ${b.customer.phone}` : ''}
                          </p>
                        </div>

                        <div className="text-left sm:text-right shrink-0">
                          <div className="text-base font-extrabold text-[#17243A] dark:text-[#E9A23B] tabular-nums">
                            ₹{Number(b.totalAmount).toLocaleString('en-IN')}
                          </div>
                          <span className="text-[11px] text-[#64748B] dark:text-[#82978A]">
                            {isPaid ? 'Paid Online' : 'Pending / Pay on Service'}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#475569] dark:text-[#CBD5E1]">
                        <div className="flex items-center gap-1.5 font-semibold tabular-nums">
                          <Clock className="w-3.5 h-3.5 text-[#E9A23B] shrink-0" />
                          <span>
                            {formatIstDate(b.startTs)} &bull; {formatIstTimeRange(b.startTs, b.endTs)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 min-w-0">
                          <MapPin className="w-3.5 h-3.5 text-[#E9A23B] shrink-0" />
                          <span className="truncate">{b.customerAddress}</span>
                        </div>
                      </div>

                      {(b.status === 'cancelled' || b.cancellationReason) && (
                        <div className="text-xs text-[#C94C4C] font-medium">
                          {formatCancellationSummary(b)}
                        </div>
                      )}

                      <div className="pt-3 border-t border-[#E6E8EB] dark:border-[#1E2B40] flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link href={`/bookings/${b.id}`}>
                            <Button variant="outline" size="sm" leftIcon={<Eye className="w-3.5 h-3.5" />}>
                              View Details
                            </Button>
                          </Link>
                          <Link href={`/messages?bookingId=${b.id}`}>
                            <Button variant="outline" size="sm" leftIcon={<MessageSquare className="w-3.5 h-3.5 text-[#17243A] dark:text-[#E9A23B]" />}>
                              Message
                            </Button>
                          </Link>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {b.status === 'pending' && (
                            <Button
                              variant="amber"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => handleBookingTransition(b.id, 'accept')}
                              leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                            >
                              {isBusy ? 'Processing...' : 'Accept'}
                            </Button>
                          )}
                          {b.status === 'confirmed' && (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => handleBookingTransition(b.id, 'start')}
                              leftIcon={<Play className="w-3.5 h-3.5 text-[#17243A] dark:text-[#E9A23B]" />}
                            >
                              {isBusy ? 'Updating...' : 'Start Visit'}
                            </Button>
                          )}
                          {['confirmed', 'in_progress'].includes(b.status) && (
                            <Button
                              variant="amber"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => handleBookingTransition(b.id, 'complete')}
                              leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                            >
                              {isBusy ? 'Updating...' : 'Mark Completed'}
                            </Button>
                          )}
                          {['pending', 'confirmed'].includes(b.status) && (
                            <Link href={`/bookings?reschedule=${b.id}`}>
                              <Button
                                variant="outline"
                                size="sm"
                                leftIcon={<Calendar className="w-3.5 h-3.5 text-[#17243A] dark:text-[#E9A23B]" />}
                              >
                                Reschedule
                              </Button>
                            </Link>
                          )}
                          {['pending', 'confirmed'].includes(b.status) && (
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => {
                                setRejectTargetBooking(b);
                                setRejectReason('');
                                setRejectError(null);
                                setRejectModalOpen(true);
                              }}
                              className="text-[#C94C4C] hover:bg-[#C94C4C]/10"
                              leftIcon={<XCircle className="w-3.5 h-3.5" />}
                            >
                              Reject / Cancel
                            </Button>
                          )}
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 1: SERVICES CATALOG */}
        {activeTab === 'services' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-heading font-bold text-[#17243A] dark:text-[#F8F6F1]">
                  Service Packages &amp; Pricing
                </h2>
                <p className="text-xs text-[#64748B] dark:text-[#82978A]">
                  Configure the services, duration, and prices customers can select
                </p>
              </div>
              <Button
                variant="amber"
                size="sm"
                onClick={handleOpenAddService}
                leftIcon={<Plus className="w-4 h-4" />}
              >
                Add Service
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {currentProvider.services.map((service) => (
                <div
                  key={service.id}
                  className={`p-5 rounded-2xl border transition-all ${
                    service.isActive
                      ? 'border-[#E6E8EB] dark:border-[#1E2B40] bg-white dark:bg-[#141F30] shadow-elevation-1'
                      : 'border-[#E6E8EB]/60 dark:border-[#1E2B40]/60 bg-[#F8F6F1] dark:bg-[#0E1624] opacity-75'
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-heading font-bold text-[#17243A] dark:text-[#F8F6F1] text-base">
                          {service.title}
                        </h3>
                        <Badge variant={service.isActive ? 'brand' : 'default'} size="sm">
                          {service.isActive ? 'Active' : 'Hidden'}
                        </Badge>
                      </div>
                      <p className="text-xs text-[#64748B] dark:text-[#82978A] mt-1 leading-relaxed">
                        {service.description}
                      </p>
                    </div>

                    <div className="text-right shrink-0 tabular-nums">
                      <div className="text-lg font-extrabold text-[#17243A] dark:text-[#E9A23B]">
                        ₹{service.price}
                      </div>
                      <span className="text-[10px] text-[#64748B] dark:text-[#82978A]">{service.durationMinutes} mins</span>
                    </div>
                  </div>

                  <div className="pt-4 mt-4 border-t border-[#E6E8EB] dark:border-[#1E2B40] flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => handleToggleServiceActive(service.id)}
                      className="text-xs font-semibold text-[#64748B] hover:text-[#17243A] dark:text-[#82978A] dark:hover:text-[#F8F6F1] flex items-center gap-1.5"
                    >
                      {service.isActive ? (
                        <>
                          <ToggleRight className="w-4 h-4 text-[#25845A]" />
                          <span>Visible to customers</span>
                        </>
                      ) : (
                        <>
                          <ToggleLeft className="w-4 h-4 text-[#82978A]" />
                          <span>Hidden from booking</span>
                        </>
                      )}
                    </button>

                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleOpenEditService(service)}
                        leftIcon={<Edit2 className="w-3.5 h-3.5" />}
                      >
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteService(service.id)}
                        className="text-[#C94C4C] hover:text-[#C94C4C] hover:bg-[#C94C4C]/10"
                        leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 2: WORKING HOURS & AVAILABILITY ENGINE */}
        {activeTab === 'availability' && (
          <div className="space-y-8">
            {/* Weekly Hours Builder */}
            <div className="bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#1E2B40] rounded-3xl p-6 sm:p-8 shadow-elevation-1">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-[#E6E8EB] dark:border-[#1E2B40] gap-3">
                <div>
                  <h2 className="text-lg font-heading font-bold text-[#17243A] dark:text-[#F8F6F1]">
                    Weekly Recurring Schedule
                  </h2>
                  <p className="text-xs text-[#64748B] dark:text-[#82978A]">
                    Defines your standard operating hours. Slots will automatically generate within these bounds.
                  </p>
                </div>
                <Button
                  variant="amber"
                  size="sm"
                  onClick={handleSaveSchedule}
                  disabled={isSavingSchedule}
                  leftIcon={<Save className="w-4 h-4" />}
                >
                  {isSavingSchedule ? 'Saving...' : 'Save Schedule'}
                </Button>
              </div>

              <div className="divide-y divide-[#E6E8EB] dark:divide-[#1E2B40] mt-2">
                {DAYS.map((day) => {
                  const rule = currentProvider.availabilityRules.find((r) => r.dayOfWeek === day);
                  const isOpen = rule?.isActive ?? false;

                  return (
                    <div key={day} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          id={`toggle-${day}`}
                          checked={isOpen}
                          onChange={() => handleToggleDay(day)}
                          className="w-4 h-4 rounded text-[#17243A] focus:ring-[#E9A23B] accent-[#17243A] dark:accent-[#E9A23B]"
                        />
                        <label htmlFor={`toggle-${day}`} className="font-bold text-xs sm:text-sm text-[#17243A] dark:text-[#F8F6F1] cursor-pointer w-28">
                          {day}
                        </label>
                        <Badge variant={isOpen ? 'brand' : 'default'} size="sm">
                          {isOpen ? 'Open' : 'Closed'}
                        </Badge>
                      </div>

                      {isOpen ? (
                        <div className="flex items-center gap-2 pl-7 sm:pl-0 flex-wrap">
                          <input
                            type="time"
                            value={rule?.startTime || '09:00'}
                            onChange={(e) => handleUpdateTime(day, 'startTime', e.target.value)}
                            className="px-2.5 py-1.5 rounded-xl border border-[#E6E8EB] dark:border-[#1E2B40] bg-[#F8F6F1] dark:bg-[#0E1624] text-base sm:text-xs font-semibold text-[#17243A] dark:text-[#F8F6F1] min-h-[44px] touch-manipulation tabular-nums"
                          />
                          <span className="text-xs text-[#64748B]">to</span>
                          <input
                            type="time"
                            value={rule?.endTime || '18:00'}
                            onChange={(e) => handleUpdateTime(day, 'endTime', e.target.value)}
                            className="px-2.5 py-1.5 rounded-xl border border-[#E6E8EB] dark:border-[#1E2B40] bg-[#F8F6F1] dark:bg-[#0E1624] text-base sm:text-xs font-semibold text-[#17243A] dark:text-[#F8F6F1] min-h-[44px] touch-manipulation tabular-nums"
                          />
                        </div>
                      ) : (
                        <div className="text-xs text-[#64748B] dark:text-[#82978A] italic pl-7 sm:pl-0">
                          Day off &bull; No slots will be bookable
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Date-Specific Exceptions & Leave Panel */}
            <div className="bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#1E2B40] rounded-3xl p-6 sm:p-8 shadow-elevation-1">
              <div className="flex items-center justify-between pb-4 border-b border-[#E6E8EB] dark:border-[#1E2B40]">
                <div>
                  <h2 className="text-lg font-heading font-bold text-[#17243A] dark:text-[#F8F6F1]">
                    Holidays &amp; Custom Date Exceptions
                  </h2>
                  <p className="text-xs text-[#64748B] dark:text-[#82978A]">
                    Block specific dates (vacation, personal leave) or set custom holiday timings
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsExceptionModalOpen(true)}
                  leftIcon={<Plus className="w-4 h-4" />}
                >
                  Add Exception
                </Button>
              </div>

              <div className="mt-4 space-y-3">
                {exceptions.length === 0 ? (
                  <p className="text-xs text-[#64748B] dark:text-[#82978A] py-4 text-center">No date exceptions scheduled.</p>
                ) : (
                  exceptions.map((exc) => (
                    <div
                      key={exc.id}
                      className="p-3.5 rounded-2xl bg-[#F8F6F1] dark:bg-[#0E1624] border border-[#E6E8EB] dark:border-[#1E2B40] flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-[#C94C4C]/10 text-[#C94C4C] flex items-center justify-center font-bold">
                          <Calendar className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-bold text-[#17243A] dark:text-[#F8F6F1] tabular-nums">
                            {exc.date} &bull; <span className="text-[#C94C4C]">{exc.reason}</span>
                          </div>
                          <div className="text-[11px] text-[#64748B] dark:text-[#82978A]">
                            Entire day blocked from customer bookings
                          </div>
                        </div>
                      </div>

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteException(exc.id)}
                        className="text-[#C94C4C] hover:bg-[#C94C4C]/10"
                        leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                      >
                        Remove
                      </Button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: LIVE SLOT SIMULATOR */}
        {activeTab === 'preview' && (
          <div className="space-y-4">
            <div className="bg-[#E9A23B]/15 border border-[#E9A23B]/40 rounded-2xl p-4 flex items-center gap-3 text-xs">
              <Sparkles className="w-5 h-5 text-[#9A5E08] dark:text-[#E9A23B] shrink-0" />
              <div className="text-[#17243A] dark:text-[#F8F6F1]">
                <span className="font-bold">
                  Live Customer Simulator:
                </span>{' '}
                This preview runs the exact same availability engine customers see. Try updating your working hours to verify.
              </div>
            </div>

            <SlotPicker
              providerId={currentProvider.id}
              provider={currentProvider as any}
              selectedServiceId={currentProvider.services[0]?.id}
              serviceDurationMinutes={currentProvider.services[0]?.durationMinutes || 60}
              onSelectSlot={(slot, date) => {
                triggerToast(`Verified open slot: ${date} at ${slot.startTime} – ${slot.endTime} IST`);
              }}
            />
          </div>
        )}

        {/* TAB 4: PROFILE SETTINGS */}
        {activeTab === 'profile' && (
          <div className="bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#1E2B40] rounded-3xl p-6 sm:p-8 shadow-elevation-1 max-w-3xl space-y-6">
            <div>
              <h2 className="text-lg font-heading font-bold text-[#17243A] dark:text-[#F8F6F1] mb-1">
                Provider Business Profile
              </h2>
              <p className="text-xs text-[#64748B] dark:text-[#82978A]">
                Update your business photo, public listing details, and service radius
              </p>
            </div>

            {/* Business Photo Upload Section */}
            <div className="p-4 sm:p-5 rounded-2xl bg-[#F8F6F1] dark:bg-[#0E1624] border border-[#E6E8EB] dark:border-[#1E2B40] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-20 h-20 rounded-2xl overflow-hidden border border-[#E6E8EB] dark:border-[#1E2B40] bg-gradient-to-br from-[#17243A] via-[#233B5D] to-[#0E1624] flex items-center justify-center shrink-0">
                    {photoPreviewUrl || (currentProvider as any).avatarUrl ? (
                      <img
                        src={photoPreviewUrl || (currentProvider as any).avatarUrl}
                        alt={currentProvider.businessName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-2xl font-extrabold text-[#F8F6F1]/85">
                        {currentProvider.businessName.charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#17243A] dark:text-[#F8F6F1]">
                      Business Card &amp; Profile Photo
                    </div>
                    <p className="text-[11px] text-[#64748B] dark:text-[#82978A] mt-0.5 max-w-sm">
                      Upload a genuine photo of your shop, team, or equipment (JPEG, PNG, or WebP, max 5 MB). Shown on public search cards and your profile.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <label className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E9A23B] hover:bg-[#D68E28] text-[#17243A] text-xs font-bold transition-colors min-h-[44px] sm:min-h-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {isUploadingPhoto
                        ? 'Uploading...'
                        : (currentProvider as any).avatarUrl
                        ? 'Replace Photo'
                        : 'Upload Photo'}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={isUploadingPhoto}
                      onChange={handleSelectBusinessPhoto}
                      className="hidden"
                    />
                  </label>

                  {(currentProvider as any).avatarUrl && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={isUploadingPhoto}
                      onClick={handleRemoveBusinessPhoto}
                      className="text-[#C94C4C] hover:bg-[#C94C4C]/10"
                    >
                      Remove
                    </Button>
                  )}
                </div>
              </div>

              {photoError && (
                <div className="p-2.5 rounded-xl bg-[#C94C4C]/10 border border-[#C94C4C]/30 text-xs text-[#C94C4C]">
                  {photoError}
                </div>
              )}
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <Input
                label="Business / Display Name"
                value={currentProvider.businessName}
                onChange={(e) => setCurrentProvider({ ...currentProvider, businessName: e.target.value })}
                required
              />

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#17243A] dark:text-[#F8F6F1]">
                  Business Description &amp; Bio
                </label>
                <textarea
                  rows={4}
                  value={currentProvider.bio}
                  onChange={(e) => setCurrentProvider({ ...currentProvider, bio: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6E8EB] dark:border-[#1E2B40] bg-[#F8F6F1] dark:bg-[#0E1624] text-base sm:text-xs text-[#17243A] dark:text-[#F8F6F1] focus:outline-none focus:ring-2 focus:ring-[#E9A23B] touch-manipulation"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Street Address / Locality"
                  value={currentProvider.address}
                  onChange={(e) => setCurrentProvider({ ...currentProvider, address: e.target.value })}
                  required
                />
                <Input
                  label={`PIN Code (${CITY_CONFIG.name})`}
                  value={currentProvider.postalCode || ''}
                  onChange={(e) => setCurrentProvider({ ...currentProvider, postalCode: e.target.value })}
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Starting Service Rate (₹ INR)"
                  type="number"
                  value={String(currentProvider.hourlyRate)}
                  onChange={(e) => setCurrentProvider({ ...currentProvider, hourlyRate: Number(e.target.value) })}
                  required
                />

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-semibold text-[#17243A] dark:text-[#F8F6F1]">
                    <span>Service Radius</span>
                    <span className="text-[#9A5E08] dark:text-[#E9A23B] tabular-nums">{currentProvider.serviceRadiusKm} km</span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={30}
                    value={currentProvider.serviceRadiusKm}
                    onChange={(e) =>
                      setCurrentProvider({ ...currentProvider, serviceRadiusKm: Number(e.target.value) })
                    }
                    className="w-full h-2 bg-[#E6E8EB] dark:bg-[#1E2B40] rounded-lg appearance-none cursor-pointer accent-[#E9A23B]"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-[#E6E8EB] dark:border-[#1E2B40] flex justify-end">
                <Button
                  type="submit"
                  variant="amber"
                  disabled={isSavingProfile}
                  leftIcon={<Save className="w-4 h-4" />}
                  className="w-full sm:w-auto min-h-[48px] touch-manipulation font-bold"
                >
                  {isSavingProfile ? 'Saving Profile...' : 'Save Profile Changes'}
                </Button>
              </div>
            </form>
          </div>
        )}

        {/* TAB 5: ANALYTICS & REVENUE INSIGHTS (Real Database Data Only) */}
        {activeTab === 'analytics' && (
          <div className="space-y-6">
            {loadingAnalytics && !analyticsData ? (
              <Card className="p-10 text-center bg-white dark:bg-[#141F30] border-[#E6E8EB] dark:border-[#1E2B40]">
                <div className="w-8 h-8 border-4 border-[#17243A] dark:border-[#E9A23B] border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                <p className="text-xs text-[#64748B] dark:text-[#82978A]">Loading real revenue &amp; booking insights...</p>
              </Card>
            ) : analyticsError && !analyticsData ? (
              <Card className="p-8 text-center bg-white dark:bg-[#141F30] border-[#E9A23B]/50">
                <AlertCircle className="w-9 h-9 text-[#E9A23B] mx-auto mb-2" />
                <p className="text-sm font-bold text-[#17243A] dark:text-[#F8F6F1]">Unable to Load Analytics</p>
                <p className="text-xs text-[#64748B] dark:text-[#82978A] mt-1 mb-4">{analyticsError}</p>
                <Button variant="outline" size="sm" onClick={loadAnalytics}>Retry</Button>
              </Card>
            ) : (
              <>
                {/* Top 4 Real KPI Metrics */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <Card className="p-5 bg-white dark:bg-[#141F30] border-[#E6E8EB] dark:border-[#1E2B40]">
                    <div className="flex items-center justify-between text-[#64748B] dark:text-[#82978A] mb-2">
                      <span className="text-xs font-bold uppercase tracking-wider">Total Booking Value</span>
                      <div className="w-8 h-8 rounded-xl bg-[#E9A23B]/15 text-[#9A5E08] dark:text-[#E9A23B] flex items-center justify-center">
                        <DollarSign className="w-4 h-4" />
                      </div>
                    </div>
                    <div className="text-2xl font-heading font-extrabold text-[#17243A] dark:text-[#E9A23B] tabular-nums">
                      ₹{(analyticsData?.kpis?.totalBookingValue ?? 0).toLocaleString('en-IN')}
                    </div>
                    <div className="mt-2 text-xs text-[#64748B] dark:text-[#82978A] tabular-nums">
                      Collected Online: ₹{(analyticsData?.kpis?.collectedPayments ?? 0).toLocaleString('en-IN')} &bull; Pending: ₹{(analyticsData?.kpis?.pendingPaymentAmount ?? 0).toLocaleString('en-IN')}
                    </div>
                  </Card>

                  <Card className="p-5 bg-white dark:bg-[#141F30] border-[#E6E8EB] dark:border-[#1E2B40]">
                    <div className="flex items-center justify-between text-[#64748B] dark:text-[#82978A] mb-2">
                      <span className="text-xs font-bold uppercase tracking-wider">Completed Visits</span>
                      <div className="w-8 h-8 rounded-xl bg-[#25845A]/15 text-[#25845A] flex items-center justify-center">
                        <CheckCircle2 className="w-4 h-4" />
                      </div>
                    </div>
                    <div className="text-2xl font-heading font-extrabold text-[#17243A] dark:text-[#F8F6F1] tabular-nums">
                      {analyticsData?.kpis?.completedBookingsCount ?? 0} visits
                    </div>
                    <div className="mt-2 text-xs text-[#64748B] dark:text-[#82978A] tabular-nums">
                      {analyticsData?.conversion?.fulfillmentRate ?? 0}% fulfillment rate &bull; {analyticsData?.kpis?.cancelledBookingsCount ?? 0} cancelled
                    </div>
                  </Card>

                  <Card className="p-5 bg-white dark:bg-[#141F30] border-[#E6E8EB] dark:border-[#1E2B40]">
                    <div className="flex items-center justify-between text-[#64748B] dark:text-[#82978A] mb-2">
                      <span className="text-xs font-bold uppercase tracking-wider">Avg Order Value (AOV)</span>
                      <div className="w-8 h-8 rounded-xl bg-[#17243A]/5 dark:bg-white/10 text-[#17243A] dark:text-[#E9A23B] flex items-center justify-center">
                        <Award className="w-4 h-4" />
                      </div>
                    </div>
                    <div className="text-2xl font-heading font-extrabold text-[#17243A] dark:text-[#F8F6F1] tabular-nums">
                      ₹{(analyticsData?.financials?.averageOrderValue ?? 0).toLocaleString('en-IN')}
                    </div>
                    <div className="mt-2 text-xs text-[#64748B] dark:text-[#82978A]">
                      Across completed bookings
                    </div>
                  </Card>

                  <Card className="p-5 bg-white dark:bg-[#141F30] border-[#E6E8EB] dark:border-[#1E2B40]">
                    <div className="flex items-center justify-between text-[#64748B] dark:text-[#82978A] mb-2">
                      <span className="text-xs font-bold uppercase tracking-wider">Customer Rating</span>
                      <div className="w-8 h-8 rounded-xl bg-[#E9A23B]/15 text-[#E9A23B] flex items-center justify-center">
                        <Star className="w-4 h-4 fill-[#E9A23B] text-[#E9A23B]" />
                      </div>
                    </div>
                    <div className="text-2xl font-heading font-extrabold text-[#17243A] dark:text-[#F8F6F1] tabular-nums">
                      {currentProvider.ratingCount > 0 ? `${Number(currentProvider.ratingAverage).toFixed(1)}★` : 'New'}
                    </div>
                    <div className="mt-2 text-xs text-[#64748B] dark:text-[#82978A] tabular-nums">
                      {analyticsData?.totalReviewsCount ?? currentProvider.ratingCount ?? 0} verified reviews
                    </div>
                  </Card>
                </div>

                {/* Split Grid: Payment Reconciliation vs Service Performance */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <Card className="p-6 bg-white dark:bg-[#141F30] border-[#E6E8EB] dark:border-[#1E2B40]">
                    <div className="flex items-center justify-between pb-4 border-b border-[#E6E8EB] dark:border-[#1E2B40] mb-4">
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-[#E9A23B]" />
                        <h3 className="font-heading font-bold text-sm text-[#17243A] dark:text-[#F8F6F1]">
                          Booking Value &amp; Payment Collection
                        </h3>
                      </div>
                      <Badge variant="brand" size="sm">INR (₹)</Badge>
                    </div>

                    <div className="space-y-3 text-xs tabular-nums">
                      <div className="flex items-center justify-between py-1">
                        <span className="text-[#64748B] dark:text-[#82978A]">Total Active Booking Value:</span>
                        <span className="font-bold text-[#17243A] dark:text-[#F8F6F1]">
                          ₹{(analyticsData?.kpis?.totalBookingValue ?? 0).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="flex items-center justify-between py-1">
                        <span className="text-[#64748B] dark:text-[#82978A]">Actual Collected Online Payments:</span>
                        <span className="font-bold text-[#25845A]">
                          ₹{(analyticsData?.kpis?.collectedPayments ?? 0).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="flex items-center justify-between py-1">
                        <span className="text-[#64748B] dark:text-[#82978A]">Pending / Pay-on-Service Amount:</span>
                        <span className="font-bold text-[#9A5E08] dark:text-[#E9A23B]">
                          ₹{(analyticsData?.kpis?.pendingPaymentAmount ?? 0).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="flex items-center justify-between py-1">
                        <span className="text-[#64748B] dark:text-[#82978A]">Completed Bookings Value:</span>
                        <span className="font-semibold text-[#17243A] dark:text-[#F8F6F1]">
                          ₹{(analyticsData?.financials?.completedGmv ?? 0).toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>
                  </Card>

                  <Card className="p-6 bg-white dark:bg-[#141F30] border-[#E6E8EB] dark:border-[#1E2B40]">
                    <div className="flex items-center justify-between pb-4 border-b border-[#E6E8EB] dark:border-[#1E2B40] mb-4">
                      <div className="flex items-center gap-2">
                        <Percent className="w-4 h-4 text-[#25845A]" />
                        <h3 className="font-heading font-bold text-sm text-[#17243A] dark:text-[#F8F6F1]">
                          Service Performance &amp; Conversion
                        </h3>
                      </div>
                      <Badge variant="success" size="sm">Live Metrics</Badge>
                    </div>

                    <div className="space-y-3 text-xs tabular-nums">
                      <div className="flex justify-between">
                        <span className="text-[#64748B] dark:text-[#82978A]">Repeat Customer Rate:</span>
                        <span className="font-bold text-[#25845A]">
                          {analyticsData?.conversion?.repeatCustomerRate ?? 0}%
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#64748B] dark:text-[#82978A]">Cancellation Rate:</span>
                        <span className="font-bold text-[#17243A] dark:text-[#F8F6F1]">
                          {analyticsData?.conversion?.cancellationRate ?? 0}%
                        </span>
                      </div>

                      <div className="pt-2 border-t border-[#E6E8EB] dark:border-[#1E2B40]">
                        <div className="font-bold text-[#17243A] dark:text-[#F8F6F1] mb-2">Top Services</div>
                        {(analyticsData?.servicePerformance || []).length === 0 ? (
                          <p className="text-[#64748B] dark:text-[#82978A]">No service booking activity recorded yet.</p>
                        ) : (
                          <div className="space-y-2">
                            {analyticsData.servicePerformance.map((srv: any) => (
                              <div key={srv.serviceId} className="flex items-center justify-between">
                                <span className="text-[#475569] dark:text-[#CBD5E1] truncate pr-2">{srv.title}</span>
                                <span className="font-semibold text-[#17243A] dark:text-[#F8F6F1] shrink-0">
                                  {srv.bookingsCount} bookings &bull; ₹{Number(srv.bookingValue).toLocaleString('en-IN')}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </Card>
                </div>

                {/* Split Grid: Localities Demand vs Rating Breakdown */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <Card className="p-6 bg-white dark:bg-[#141F30] border-[#E6E8EB] dark:border-[#1E2B40]">
                    <div className="flex items-center justify-between pb-4 border-b border-[#E6E8EB] dark:border-[#1E2B40] mb-4">
                      <div className="flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-[#E9A23B]" />
                        <h3 className="font-heading font-bold text-sm text-[#17243A] dark:text-[#F8F6F1]">
                          {CITY_CONFIG.name} Localities Served
                        </h3>
                      </div>
                      <span className="text-[11px] text-[#64748B] dark:text-[#82978A] font-bold">Share of Bookings</span>
                    </div>

                    {(analyticsData?.localityDemand || []).length === 0 ? (
                      <p className="text-xs text-[#64748B] dark:text-[#82978A] py-4 text-center">
                        No locality booking data recorded yet.
                      </p>
                    ) : (
                      <div className="space-y-3 text-xs tabular-nums">
                        {analyticsData.localityDemand.map((loc: any) => (
                          <div key={loc.locality}>
                            <div className="flex items-center justify-between mb-1">
                              <span className="font-bold text-[#17243A] dark:text-[#F8F6F1]">{loc.locality}</span>
                              <div className="text-right">
                                <span className="font-bold text-[#17243A] dark:text-[#F8F6F1]">
                                  ₹{Number(loc.revenue || 0).toLocaleString('en-IN')}
                                </span>
                                <span className="text-[#64748B] dark:text-[#82978A] text-[10px] ml-1.5">
                                  ({loc.count} visits &bull; {loc.percentageShare}%)
                                </span>
                              </div>
                            </div>
                            <div className="w-full bg-[#F8F6F1] dark:bg-[#0E1624] h-1.5 rounded-full overflow-hidden">
                              <div
                                className="bg-[#17243A] dark:bg-[#E9A23B] h-1.5 rounded-full"
                                style={{ width: `${loc.percentageShare}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>

                  <Card className="p-6 bg-white dark:bg-[#141F30] border-[#E6E8EB] dark:border-[#1E2B40]">
                    <div className="flex items-center justify-between pb-4 border-b border-[#E6E8EB] dark:border-[#1E2B40] mb-4">
                      <div className="flex items-center gap-2">
                        <Star className="w-4 h-4 text-[#E9A23B] fill-[#E9A23B]" />
                        <h3 className="font-heading font-bold text-sm text-[#17243A] dark:text-[#F8F6F1]">
                          Rating Distribution
                        </h3>
                      </div>
                      <Badge variant="warning" size="sm">Verified Reviews</Badge>
                    </div>

                    <div className="space-y-2.5 text-xs tabular-nums">
                      {[5, 4, 3, 2, 1].map((star) => {
                        const count = analyticsData?.ratingDistribution?.[star] ?? 0;
                        const total = analyticsData?.totalReviewsCount || 0;
                        const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                        return (
                          <div key={star} className="flex items-center gap-3">
                            <div className="flex items-center gap-1 w-12 font-bold text-[#17243A] dark:text-[#F8F6F1]">
                              <span>{star}</span>
                              <Star className="w-3 h-3 fill-[#E9A23B] text-[#E9A23B]" />
                            </div>
                            <div className="flex-1 bg-[#F8F6F1] dark:bg-[#0E1624] h-2 rounded-full overflow-hidden">
                              <div
                                className="bg-[#E9A23B] h-2 rounded-full"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="text-[11px] text-[#64748B] dark:text-[#82978A] w-16 text-right font-mono">
                              {count} ({pct}%)
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </Card>
                </div>
              </>
            )}
          </div>
        )}
      </main>

      {/* Service Modal */}
      <Modal
        isOpen={isServiceModalOpen}
        onClose={() => setIsServiceModalOpen(false)}
        title={editingServiceId ? 'Edit Service Package' : 'Add New Service Package'}
      >
        <form onSubmit={handleSaveService} className="space-y-4">
          <Input
            label="Service Title"
            placeholder="e.g. Master DB Switchboard Overhaul"
            value={serviceForm.title}
            onChange={(e) => setServiceForm({ ...serviceForm, title: e.target.value })}
            required
          />

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#17243A] dark:text-[#F8F6F1]">
              Service Scope &amp; Description
            </label>
            <textarea
              rows={3}
              placeholder="Explain what is included in this visit..."
              value={serviceForm.description}
              onChange={(e) => setServiceForm({ ...serviceForm, description: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6E8EB] dark:border-[#1E2B40] bg-[#F8F6F1] dark:bg-[#0E1624] text-xs text-[#17243A] dark:text-[#F8F6F1] focus:outline-none focus:ring-2 focus:ring-[#E9A23B]"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Price (₹ INR)"
              type="number"
              value={String(serviceForm.price)}
              onChange={(e) => setServiceForm({ ...serviceForm, price: Number(e.target.value) })}
              required
            />
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#17243A] dark:text-[#F8F6F1]">
                Duration (Minutes)
              </label>
              <select
                value={serviceForm.durationMinutes}
                onChange={(e) => setServiceForm({ ...serviceForm, durationMinutes: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6E8EB] dark:border-[#1E2B40] bg-[#F8F6F1] dark:bg-[#0E1624] text-xs text-[#17243A] dark:text-[#F8F6F1] focus:outline-none focus:ring-2 focus:ring-[#E9A23B]"
              >
                <option value={30}>30 mins</option>
                <option value={45}>45 mins</option>
                <option value={60}>60 mins (1 hr)</option>
                <option value={90}>90 mins (1.5 hrs)</option>
                <option value={120}>120 mins (2 hrs)</option>
              </select>
            </div>
          </div>

          <div className="pt-3 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setIsServiceModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="amber" disabled={isSavingService}>
              {editingServiceId ? 'Save Changes' : 'Create Package'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Exception Modal */}
      <Modal
        isOpen={isExceptionModalOpen}
        onClose={() => setIsExceptionModalOpen(false)}
        title="Schedule Date Off / Holiday"
      >
        <div className="space-y-4">
          <Input
            label="Date"
            type="date"
            value={exceptionForm.date}
            onChange={(e) => setExceptionForm({ ...exceptionForm, date: e.target.value })}
            required
          />

          <Input
            label="Reason for Exception"
            placeholder="e.g. Personal Leave, Medical Appointment"
            value={exceptionForm.reason}
            onChange={(e) => setExceptionForm({ ...exceptionForm, reason: e.target.value })}
            required
          />

          <div className="p-3 rounded-xl bg-[#E9A23B]/15 border border-[#E9A23B]/40 text-[#9A5E08] dark:text-[#E9A23B] text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>Customers will not be able to book any slots on this day.</span>
          </div>

          <div className="pt-3 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setIsExceptionModalOpen(false)}>
              Cancel
            </Button>
            <Button type="button" variant="amber" disabled={isSavingException} onClick={handleAddException}>
              {isSavingException ? 'Saving...' : 'Schedule Day Off'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Reject / Cancel Booking Modal */}
      <Modal
        isOpen={rejectModalOpen}
        onClose={() => {
          if (!actionBookingId) setRejectModalOpen(false);
        }}
        title="Reject / Cancel Booking"
      >
        <div className="space-y-4">
          <p className="text-xs text-[#64748B] dark:text-[#82978A]">
            Provide a reason for cancelling booking{' '}
            <strong className="text-[#17243A] dark:text-[#F8F6F1]">
              #{rejectTargetBooking?.bookingNumber}
            </strong>
            . The customer will be notified immediately.
          </p>

          <Input
            label="Reason (min. 5 characters)"
            placeholder="e.g. Emergency schedule conflict"
            value={rejectReason}
            onChange={(e) => {
              setRejectReason(e.target.value);
              if (rejectError) setRejectError(null);
            }}
            required
          />

          {rejectError && (
            <div className="p-3 rounded-xl bg-[#C94C4C]/10 border border-[#C94C4C]/30 text-xs text-[#C94C4C]">
              {rejectError}
            </div>
          )}

          <div className="pt-2 flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              disabled={Boolean(actionBookingId)}
              onClick={() => setRejectModalOpen(false)}
            >
              Keep Booking
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={Boolean(actionBookingId) || rejectReason.trim().length < 5}
              onClick={handleRejectBooking}
            >
              {actionBookingId ? 'Cancelling...' : 'Confirm Cancellation'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Footer */}
      <Footer />
    </div>
  );
}
