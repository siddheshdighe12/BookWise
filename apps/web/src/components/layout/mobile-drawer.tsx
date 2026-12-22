'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Home,
  Search,
  HelpCircle,
  Briefcase,
  Calendar,
  MessageSquare,
  ShieldCheck,
  User,
  LogOut,
  MapPin,
  ChevronRight,
  ExternalLink,
  Phone,
  Sliders,
  Star,
  Users,
} from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuthStore } from '@/stores/authStore';

interface MobileDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  currentLocality?: string;
  onOpenLocalityPicker?: () => void;
}

export function MobileDrawer({
  isOpen,
  onClose,
  currentLocality = 'All Mumbai',
  onOpenLocalityPicker,
}: MobileDrawerProps) {
  const pathname = usePathname();
  const { user, isAuthenticated, logout } = useAuthStore();
  const drawerRef = React.useRef<HTMLDivElement>(null);

  // Close drawer on route change
  React.useEffect(() => {
    onClose();
  }, [pathname, onClose]);

  // Handle ESC key and focus trapping
  React.useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    // Prevent body scroll when drawer is open
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop Overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm lg:hidden"
            aria-hidden="true"
          />

          {/* Drawer Panel */}
          <motion.div
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="Navigation Menu"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className="fixed top-0 bottom-0 right-0 z-50 w-full max-w-xs sm:max-w-sm bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col justify-between overflow-y-auto lg:hidden pt-safe pb-safe"
          >
            {/* Drawer Header */}
            <div>
              <div className="flex items-center justify-between p-4 border-b border-slate-100 dark:border-slate-800">
                <Logo size="sm" />
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close menu"
                  className="touch-target-min p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* User Account Snippet or Sign In Banner */}
              <div className="p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30">
                {isAuthenticated && user ? (
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-brand-600 text-white font-extrabold flex items-center justify-center text-sm shadow-sm">
                        {user.name ? user.name.charAt(0).toUpperCase() : 'U'}
                      </div>
                      <div className="leading-tight">
                        <div className="text-sm font-bold text-slate-900 dark:text-white truncate max-w-[150px]">
                          {user.name}
                        </div>
                        <div className="text-xs text-slate-400 truncate max-w-[150px]">{user.email}</div>
                      </div>
                    </div>
                    <Badge
                      variant={user.role === 'PROVIDER' ? 'warning' : user.role === 'ADMIN' ? 'destructive' : 'brand'}
                      size="sm"
                    >
                      {user.role}
                    </Badge>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Welcome to Bookwise Mumbai
                    </div>
                    <div className="flex items-center gap-2">
                      <Link href="/auth/login" className="flex-1" onClick={onClose}>
                        <Button variant="outline" size="sm" className="w-full min-h-[44px]">
                          Sign in
                        </Button>
                      </Link>
                      <Link href="/auth/signup" className="flex-1" onClick={onClose}>
                        <Button variant="primary" size="sm" className="w-full min-h-[44px]">
                          Get started
                        </Button>
                      </Link>
                    </div>
                  </div>
                )}
              </div>

              {/* Primary Navigation Links */}
              <div className="p-3 space-y-1">
                <div className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Explore Services
                </div>

                <Link
                  href="/"
                  onClick={onClose}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition-colors min-h-[44px] ${
                    pathname === '/'
                      ? 'bg-brand-50 dark:bg-brand-950/60 text-brand-600 dark:text-brand-400'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Home className="w-4 h-4 text-brand-500" />
                    <span>Home & Categories</span>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                </Link>

                <Link
                  href="/providers"
                  onClick={onClose}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition-colors min-h-[44px] ${
                    pathname?.startsWith('/providers')
                      ? 'bg-brand-50 dark:bg-brand-950/60 text-brand-600 dark:text-brand-400'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Search className="w-4 h-4 text-brand-500" />
                    <span>Find Providers & Map</span>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                </Link>

                <Link
                  href="/#how-it-works"
                  onClick={onClose}
                  className="flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors min-h-[44px]"
                >
                  <div className="flex items-center gap-2.5">
                    <HelpCircle className="w-4 h-4 text-brand-500" />
                    <span>How Bookwise Works</span>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                </Link>

                {/* Role Specific Section */}
                {user?.role === 'PROVIDER' && (
                  <>
                    <div className="px-3 pt-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Provider Portal
                    </div>
                    <Link
                      href="/dashboard/provider"
                      onClick={onClose}
                      className="flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[44px]"
                    >
                      <div className="flex items-center gap-2.5">
                        <Briefcase className="w-4 h-4 text-amber-500" />
                        <span>Provider Hub & Earnings</span>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                    </Link>
                  </>
                )}

                {user?.role === 'ADMIN' && (
                  <>
                    <div className="px-3 pt-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Administration
                    </div>
                    <Link
                      href="/dashboard/admin"
                      onClick={onClose}
                      className="flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[44px]"
                    >
                      <div className="flex items-center gap-2.5">
                        <Sliders className="w-4 h-4 text-rose-500" />
                        <span>Admin Panel & Verification</span>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                    </Link>
                  </>
                )}

                {isAuthenticated && user && (
                  <Link
                    href="/profile"
                    onClick={onClose}
                    className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition-colors min-h-[44px] ${
                      pathname === '/profile'
                        ? 'bg-brand-50 dark:bg-brand-950/60 text-brand-600 dark:text-brand-400'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <User className="w-4 h-4 text-brand-500" />
                      <span>My Profile</span>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                  </Link>
                )}

                {/* Secondary Links */}
                <div className="px-3 pt-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Partnership & Support
                </div>

                <Link
                  href="/auth/signup?role=PROVIDER"
                  onClick={onClose}
                  className="flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[44px]"
                >
                  <div className="flex items-center gap-2.5">
                    <Briefcase className="w-4 h-4 text-emerald-500" />
                    <span>Become a Provider in Mumbai</span>
                  </div>
                  <Badge variant="warning" size="sm">Earn ₹35k+</Badge>
                </Link>

                <div className="px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800/60 text-xs text-slate-600 dark:text-slate-300 space-y-1">
                  <div className="font-bold flex items-center gap-1.5 text-slate-900 dark:text-white">
                    <MapPin className="w-3.5 h-3.5 text-accent-500" />
                    <span>Current Area: {currentLocality}</span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-tight">
                    Covering 18 localities in Mumbai & MMR with zero double-booking guarantee.
                  </p>
                </div>
              </div>
            </div>

            {/* Drawer Footer */}
            <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30 space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Support: +91 22 4000 5678</span>
                </span>
                <span className="font-bold">₹ INR (IST)</span>
              </div>

              {isAuthenticated && user && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    logout();
                    onClose();
                  }}
                  className="w-full min-h-[44px] text-rose-600 border-rose-200 dark:border-rose-900/40 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  leftIcon={<LogOut className="w-4 h-4" />}
                >
                  Sign Out
                </Button>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

