'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Home,
  Search,
  Calendar,
  MessageSquare,
  LogOut,
  LogIn,
  UserPlus,
  ChevronRight,
  MapPin,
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

const PRIMARY_MENU_ITEMS = [
  { href: '/', label: 'Home', icon: Home, exact: true },
  { href: '/providers', label: 'Find Services / Explore', icon: Search, exact: false },
  { href: '/bookings', label: 'My Bookings', icon: Calendar, exact: false },
  { href: '/messages', label: 'Messages', icon: MessageSquare, exact: false },
] as const;

export function MobileDrawer({
  isOpen,
  onClose,
  currentLocality = 'All Mumbai',
}: MobileDrawerProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, logout } = useAuthStore();
  const closeButtonRef = React.useRef<HTMLButtonElement>(null);
  const prevPathnameRef = React.useRef(pathname);

  // Close drawer only when route actually changes (never on render-unstable callback identity)
  React.useEffect(() => {
    if (prevPathnameRef.current !== pathname) {
      prevPathnameRef.current = pathname;
      onClose();
    }
  }, [pathname, onClose]);

  // Handle Escape key, background scroll lock, and initial focus when drawer opens
  React.useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    const originalBodyOverflow = document.body.style.overflow;
    const originalHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    const focusTimer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 30);

    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = originalBodyOverflow;
      document.documentElement.style.overflow = originalHtmlOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const activeMenuHref = React.useMemo(() => {
    if (!pathname) return null;
    let bestHref: string | null = null;
    for (const item of PRIMARY_MENU_ITEMS) {
      const matches = item.exact
        ? pathname === item.href
        : pathname === item.href || pathname.startsWith(`${item.href}/`);
      if (matches && (!bestHref || item.href.length > bestHref.length)) {
        bestHref = item.href;
      }
    }
    return bestHref;
  }, [pathname]);

  const handleSignOut = async () => {
    await logout();
    onClose();
    router.push('/auth/login');
  };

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
            className="fixed inset-0 z-[60] bg-slate-950/60 backdrop-blur-sm lg:hidden"
            aria-hidden="true"
          />

          {/* Slide-In Drawer Panel */}
          <motion.div
            id="mobile-navigation-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile Navigation Menu"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            className="fixed top-0 bottom-0 right-0 z-[70] w-full max-w-xs sm:max-w-sm bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col justify-between overflow-y-auto lg:hidden pt-safe pb-safe"
          >
            <div>
              {/* Drawer Header */}
              <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-100 dark:border-slate-800">
                <div onClick={onClose}>
                  <Logo size="sm" />
                </div>
                <button
                  ref={closeButtonRef}
                  type="button"
                  onClick={onClose}
                  aria-label="Close navigation menu"
                  className="inline-flex items-center justify-center w-10 h-10 rounded-xl text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Account Status Summary */}
              <div className="p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40">
                {isAuthenticated && user ? (
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-2xl bg-brand-600 text-white font-extrabold flex items-center justify-center text-sm shadow-sm shrink-0">
                        {user.name ? user.name.charAt(0).toUpperCase() : 'U'}
                      </div>
                      <div className="leading-tight min-w-0">
                        <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {user.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {user.email}
                        </div>
                      </div>
                    </div>
                    <Badge
                      variant={
                        user.role === 'PROVIDER'
                          ? 'warning'
                          : user.role === 'ADMIN'
                          ? 'destructive'
                          : 'brand'
                      }
                      size="sm"
                      className="shrink-0"
                    >
                      {user.role}
                    </Badge>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Sign in to manage bookings and messages
                    </div>
                    <div className="flex items-center gap-2">
                      <Link href="/auth/login" className="flex-1" onClick={onClose}>
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full min-h-[44px]"
                          leftIcon={<LogIn className="w-4 h-4" />}
                        >
                          Login
                        </Button>
                      </Link>
                      <Link href="/auth/signup" className="flex-1" onClick={onClose}>
                        <Button
                          variant="primary"
                          size="sm"
                          className="w-full min-h-[44px]"
                          leftIcon={<UserPlus className="w-4 h-4" />}
                        >
                          Sign Up
                        </Button>
                      </Link>
                    </div>
                  </div>
                )}
              </div>

              {/* Primary Navigation Menu */}
              <nav aria-label="Mobile menu items" className="p-3 space-y-1.5">
                {PRIMARY_MENU_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeMenuHref === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onClose}
                      aria-current={isActive ? 'page' : undefined}
                      className={`flex items-center justify-between px-3.5 py-3 rounded-xl text-sm font-bold transition-colors min-h-[48px] ${
                        isActive
                          ? 'bg-brand-50 dark:bg-brand-950/60 text-brand-600 dark:text-brand-400 border border-brand-200/70 dark:border-brand-800/60'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            isActive ? 'text-brand-600 dark:text-brand-400' : 'text-slate-400'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </div>
                      <ChevronRight
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? 'text-brand-500' : 'text-slate-400'
                        }`}
                      />
                    </Link>
                  );
                })}

                {isAuthenticated && user && (
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-sm font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors min-h-[48px] mt-2 border border-rose-200/70 dark:border-rose-900/40"
                  >
                    <div className="flex items-center gap-3">
                      <LogOut className="w-4 h-4 shrink-0" />
                      <span>Sign Out</span>
                    </div>
                    <ChevronRight className="w-4 h-4 shrink-0 opacity-70" />
                  </button>
                )}
              </nav>
            </div>

            {/* Footer Locality Summary */}
            <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300">
                  <MapPin className="w-3.5 h-3.5 text-accent-500 shrink-0" />
                  <span>{currentLocality}</span>
                </span>
                <span className="font-bold">₹ INR &bull; IST</span>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
