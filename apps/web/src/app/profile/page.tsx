'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  User as UserIcon,
  Mail,
  Phone,
  ShieldCheck,
  Calendar,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import { Navbar } from '@/components/layout/navbar';
import { Footer } from '@/components/layout/footer';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ApiClient } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import { formatIstDate } from '@/lib/dateTime';

interface ProfileData {
  id: string;
  email: string;
  name: string;
  phone?: string | null;
  role: 'CUSTOMER' | 'PROVIDER' | 'ADMIN';
  avatarUrl?: string | null;
  isVerified: boolean;
  createdAt: string;
}

export default function ProfilePage() {
  const router = useRouter();
  const { user, token, isAuthenticated, isLoading: isAuthLoading, checkSession, setUser } = useAuthStore();

  const [profile, setProfile] = React.useState<ProfileData | null>(null);
  const [name, setName] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = React.useState<string | null>(null);

  React.useEffect(() => {
    checkSession();
  }, [checkSession]);

  const loadProfile = React.useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setLoadError(null);
    try {
      const res = await ApiClient.get<{ user: ProfileData }>('/auth/profile');
      if (res.success && res.data?.user) {
        const p = res.data.user;
        setProfile(p);
        setName(p.name || '');
        setPhone(p.phone || '');
      } else {
        setLoadError(res.error?.message || 'Unable to load your profile.');
      }
    } catch {
      setLoadError('Unable to reach the profile service. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  React.useEffect(() => {
    if (isAuthLoading) return;
    if (!isAuthenticated) {
      router.replace('/auth/login?redirect=/profile');
      return;
    }
    loadProfile();
  }, [isAuthLoading, isAuthenticated, router, loadProfile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();

    if (trimmedName.length < 2) {
      setSaveError('Name must be at least 2 characters.');
      return;
    }

    if (trimmedPhone && !/^(?:\+91|91)?[6-9]\d{9}$/.test(trimmedPhone)) {
      setSaveError('Please enter a valid Indian mobile number (e.g. +919876543210 or 9876543210).');
      return;
    }

    setSaving(true);
    setSaveError(null);
    setSaveSuccess(null);

    try {
      const res = await ApiClient.patch<{ user: ProfileData }>('/auth/profile', {
        name: trimmedName,
        phone: trimmedPhone || null,
      });

      if (res.success && res.data?.user) {
        const updated = res.data.user;
        setProfile(updated);
        setName(updated.name);
        setPhone(updated.phone || '');
        if (user) {
          setUser({ ...user, name: updated.name }, token);
        }
        setSaveSuccess('Your profile has been updated.');
      } else {
        setSaveError(res.error?.message || 'Unable to update profile.');
      }
    } catch {
      setSaveError('Unable to save changes. Please check your connection and try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F6F1] dark:bg-[#0E1624] flex flex-col justify-between overflow-x-clip">
      <Navbar />

      <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 sm:pb-10 flex-1 w-full">
        <div className="mb-6">
          <h1 className="text-2xl sm:text-3xl font-heading font-bold text-[#17243A] dark:text-[#F8F6F1] tracking-tight">
            My Account &amp; Profile
          </h1>
          <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#82978A] mt-1">
            Manage your personal contact information used for BookWise appointments.
          </p>
        </div>

        {isAuthLoading || loading ? (
          <Card className="p-8 text-center bg-white dark:bg-[#141F30] border-[#E6E8EB] dark:border-[#1E2B40]">
            <div className="w-8 h-8 border-4 border-[#17243A] dark:border-[#E9A23B] border-t-transparent rounded-full animate-spin mx-auto mb-2" />
            <p className="text-xs text-[#64748B] dark:text-[#82978A]">Loading your account details...</p>
          </Card>
        ) : loadError ? (
          <Card className="p-8 text-center bg-white dark:bg-[#141F30] border-[#E9A23B]/50">
            <AlertCircle className="w-9 h-9 text-[#E9A23B] mx-auto mb-3" />
            <h2 className="font-heading font-bold text-base text-[#17243A] dark:text-[#F8F6F1]">
              Unable to Load Profile
            </h2>
            <p className="text-xs text-[#64748B] dark:text-[#82978A] mt-1 mb-4">{loadError}</p>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
              onClick={loadProfile}
            >
              Retry
            </Button>
          </Card>
        ) : (
          <div className="space-y-6">
            {/* Account Summary Card */}
            <Card className="p-6 bg-white dark:bg-[#141F30] border-[#E6E8EB] dark:border-[#1E2B40] shadow-elevation-1">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E6E8EB] dark:border-[#1E2B40]">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-[#17243A] dark:bg-[#E9A23B] text-[#F8F6F1] dark:text-[#17243A] flex items-center justify-center font-extrabold text-lg shrink-0">
                    {(profile?.name || user?.name || 'U').charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="font-heading font-bold text-base text-[#17243A] dark:text-[#F8F6F1]">
                        {profile?.name || user?.name}
                      </h2>
                      <Badge variant="brand" size="sm">
                        {profile?.role || user?.role}
                      </Badge>
                    </div>
                    <div className="text-xs text-[#64748B] dark:text-[#82978A] flex items-center gap-1.5 mt-0.5">
                      <Mail className="w-3.5 h-3.5" />
                      <span>{profile?.email || user?.email}</span>
                    </div>
                  </div>
                </div>

                {profile?.createdAt && (
                  <div className="text-xs text-[#64748B] dark:text-[#82978A] flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#E9A23B]" />
                    <span>Joined {formatIstDate(profile.createdAt)}</span>
                  </div>
                )}
              </div>

              {/* Editable Form */}
              <form onSubmit={handleSubmit} className="pt-5 space-y-4">
                <Input
                  label="Full Name"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setSaveError(null);
                    setSaveSuccess(null);
                  }}
                  leftIcon={<UserIcon className="w-4 h-4" />}
                  placeholder="Enter your full name"
                  required
                />

                <Input
                  label="Mobile Number (India)"
                  type="tel"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    setSaveError(null);
                    setSaveSuccess(null);
                  }}
                  leftIcon={<Phone className="w-4 h-4" />}
                  placeholder="+919876543210"
                />

                <div className="p-3 rounded-xl bg-[#F8F6F1] dark:bg-[#0E1624] border border-[#E6E8EB] dark:border-[#1E2B40] text-xs text-[#64748B] dark:text-[#82978A] flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#25845A] shrink-0" />
                  <span>
                    Account email and role are managed securely by BookWise authentication and cannot be altered here.
                  </span>
                </div>

                {saveError && (
                  <div className="p-3 rounded-xl bg-[#C94C4C]/10 border border-[#C94C4C]/30 text-xs text-[#C94C4C]">
                    {saveError}
                  </div>
                )}

                {saveSuccess && (
                  <div className="p-3 rounded-xl bg-[#25845A]/15 border border-[#25845A]/30 text-xs text-[#25845A] flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{saveSuccess}</span>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                  <Link href="/bookings" className="text-xs font-semibold text-[#17243A] dark:text-[#E9A23B] hover:underline">
                    View My Bookings &rarr;
                  </Link>
                  <Button
                    type="submit"
                    variant="amber"
                    disabled={saving}
                    className="min-h-[44px] sm:min-h-0 touch-manipulation font-bold"
                  >
                    {saving ? 'Saving Changes...' : 'Save Profile'}
                  </Button>
                </div>
              </form>
            </Card>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
