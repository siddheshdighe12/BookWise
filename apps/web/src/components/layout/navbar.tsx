'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MapPin,
  Menu,
  X,
  LogOut,
  User as UserIcon,
  Calendar,
  MessageSquare,
  Briefcase,
  Sliders,
  ChevronDown,
  Search,
  Sparkles,
  HelpCircle,
} from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ThemeToggle } from '@/components/theme-toggle';
import { NotificationBell } from '@/components/notifications/notification-bell';
import { MobileDrawer } from '@/components/layout/mobile-drawer';
import { useAuthStore } from '@/stores/authStore';
import { MUMBAI_AREAS, CITY_CONFIG } from '@bookwise/shared';

interface NavbarProps {
  currentLocality?: string;
  onSelectLocality?: (locality: string) => void;
}

export function Navbar({ currentLocality = 'All Mumbai', onSelectLocality }: NavbarProps) {
  const pathname = usePathname();
  const { user, isAuthenticated, logout, checkSession } = useAuthStore();
  const [mobileDrawerOpen, setMobileDrawerOpen] = React.useState(false);
  const [localityDropdownOpen, setLocalityDropdownOpen] = React.useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = React.useState(false);
  const [areaSearchQuery, setAreaSearchQuery] = React.useState('');

  const closeMobileDrawer = React.useCallback(() => {
    setMobileDrawerOpen(false);
  }, []);

  React.useEffect(() => {
    checkSession();
  }, [checkSession]);

  // Close menus on route change
  React.useEffect(() => {
    setMobileDrawerOpen(false);
    setUserDropdownOpen(false);
    setLocalityDropdownOpen(false);
  }, [pathname]);

  // Filter localities based on user typing
  const filteredLocalities = React.useMemo(() => {
    if (!areaSearchQuery.trim()) return MUMBAI_AREAS;
    const q = areaSearchQuery.toLowerCase();
    return MUMBAI_AREAS.filter(
      (loc) => loc.name.toLowerCase().includes(q) || loc.pin.includes(q)
    );
  }, [areaSearchQuery]);

  // Determine user role and corresponding navigation links
  // Role-aware navigation rules:
  // - Logged out: Find Services · How it works · Become a Provider
  // - Customer: Find Services · My Bookings · Messages
  // - Provider: Dashboard · Bookings · Messages
  // - Admin: Admin panel
  const getNavLinks = () => {
    if (!isAuthenticated || !user) {
      return [
        { href: '/providers', label: 'Find Services', icon: Sparkles },
        { href: '/#how-it-works', label: 'How it works', icon: HelpCircle },
        { href: '/auth/signup?role=PROVIDER', label: 'Become a Provider', icon: Briefcase },
      ];
    }

    if (user.role === 'ADMIN') {
      return [
        { href: '/dashboard/admin', label: 'Admin Panel', icon: Sliders },
      ];
    }

    if (user.role === 'PROVIDER') {
      return [
        { href: '/dashboard/provider', label: 'Dashboard', icon: Briefcase },
        { href: '/bookings', label: 'Bookings', icon: Calendar },
        { href: '/messages', label: 'Messages', icon: MessageSquare },
      ];
    }

    // Default: Customer
    return [
      { href: '/providers', label: 'Find Services', icon: Sparkles },
      { href: '/bookings', label: 'My Bookings', icon: Calendar },
      { href: '/messages', label: 'Messages', icon: MessageSquare },
    ];
  };

  const navLinks = getNavLinks();

  const activeDesktopNavHref = React.useMemo(() => {
    if (!pathname) return null;
    let best: string | null = null;
    for (const link of navLinks) {
      if (link.href.startsWith('/#')) continue;
      const matches = pathname === link.href || (link.href !== '/' && pathname.startsWith(`${link.href}/`));
      if (matches && (!best || link.href.length > best.length)) {
        best = link.href;
      }
    }
    return best;
  }, [navLinks, pathname]);

  return (
    <>
      <header className="sticky top-0 z-50 glass-nav border-b border-slate-200/70 dark:border-slate-800/70 transition-colors">
      <div className="max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-1.5 sm:gap-3">
        {/* Brand Logo & Single Location Selector */}
        <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
          <Logo size="sm" className="sm:hidden shrink-0" />
          <Logo size="md" className="hidden sm:flex shrink-0" />

          {/* Single Location Selector: "Mumbai ▾" with Area Search Inside */}
          <div className="relative min-w-0">
            <button
              type="button"
              aria-haspopup="listbox"
              aria-expanded={localityDropdownOpen}
              aria-label={`Select ${CITY_CONFIG.name} locality`}
              onClick={() => {
                setLocalityDropdownOpen(!localityDropdownOpen);
                setUserDropdownOpen(false);
              }}
              className="flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-xs font-semibold text-[#202938] dark:text-slate-200 bg-white dark:bg-[#141F30] hover:bg-[#EFECE3]/70 dark:hover:bg-[#17243A] px-2.5 sm:px-3 py-1.5 rounded-xl border border-[#E6E8EB] dark:border-[#233B5D] transition-colors focus-visible:ring-2 focus-visible:ring-[#233B5D] focus-visible:outline-none min-h-[36px] min-[375px]:min-h-[40px] lg:min-h-0"
            >
              <MapPin className="w-3.5 h-3.5 text-[#E9A23B] shrink-0" />
              <span className="truncate max-w-[66px] min-[375px]:max-w-[96px] sm:max-w-[130px]">
                {currentLocality?.startsWith('All ') ? CITY_CONFIG.name : currentLocality}
              </span>
              <ChevronDown className="w-3 h-3 text-[#687385] shrink-0" />
            </button>

            {localityDropdownOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setLocalityDropdownOpen(false)}
                />
                <div className="absolute left-0 mt-2 w-72 rounded-2xl bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#233B5D] shadow-elevation-3 z-50 p-2.5">
                  <div className="px-2 pb-2 text-[11px] font-bold uppercase tracking-wider text-[#687385] flex items-center justify-between">
                    <span>Select {CITY_CONFIG.name} Area</span>
                    <span className="text-[10px] text-[#233B5D] dark:text-[#E9A23B] lowercase font-medium">
                      {CITY_CONFIG.areas.length} localities
                    </span>
                  </div>

                  {/* Area Search Input */}
                  <div className="relative mb-2">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search area (e.g. Bandra, Powai)..."
                      value={areaSearchQuery}
                      onChange={(e) => setAreaSearchQuery(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 rounded-xl text-xs bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-brand-500"
                      autoFocus
                    />
                  </div>

                  <div className="max-h-60 overflow-y-auto space-y-0.5 pr-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectLocality?.(`All ${CITY_CONFIG.name}`);
                        setLocalityDropdownOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold transition-colors ${
                        currentLocality?.startsWith('All ')
                          ? 'bg-brand-50 dark:bg-brand-950/60 text-brand-600 dark:text-brand-400'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      All {CITY_CONFIG.name} (Citywide)
                    </button>

                    {filteredLocalities.map((loc) => (
                      <button
                        key={loc.name}
                        type="button"
                        onClick={() => {
                          onSelectLocality?.(loc.name);
                          setLocalityDropdownOpen(false);
                        }}
                        className={`w-full text-left px-3 py-2 rounded-xl text-xs font-medium transition-colors flex items-center justify-between ${
                          currentLocality === loc.name
                            ? 'bg-brand-50 dark:bg-brand-950/60 text-brand-600 dark:text-brand-400 font-bold'
                            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span>{loc.name}</span>
                        <span className="text-[10px] text-slate-400 font-normal">
                          PIN {loc.pin}
                        </span>
                      </button>
                    ))}

                    {filteredLocalities.length === 0 && (
                      <div className="px-3 py-4 text-center text-xs text-slate-400">
                        No Mumbai area matching &ldquo;{areaSearchQuery}&rdquo;
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Desktop Role-Aware Navigation Links (Preserved strictly for desktop >= 1024px) */}
        <nav className="hidden lg:flex items-center gap-1 lg:gap-1.5">
          {navLinks.map((link) => {
            const isActive = activeDesktopNavHref === link.href;
            return (
              <Link key={link.href} href={link.href}>
                <span
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all inline-flex items-center gap-1.5 ${
                    isActive
                      ? 'bg-[#17243A] dark:bg-[#233B5D] text-white shadow-xs'
                      : 'text-[#566173] dark:text-[#A9B4C6] hover:text-[#17243A] dark:hover:text-white hover:bg-[#EFECE3]/60 dark:hover:bg-[#17243A]/70'
                  }`}
                >
                  {link.label}
                </span>
              </Link>
            );
          })}
        </nav>

        {/* Right Section: Notifications, Theme, Auth / Avatar Menu */}
        <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
          {isAuthenticated && user && <NotificationBell />}
          <ThemeToggle />

          {/* User Auth Info (Desktop >= 1024px) */}
          {isAuthenticated && user ? (
            <div className="relative hidden lg:block">
              <button
                type="button"
                onClick={() => {
                  setUserDropdownOpen(!userDropdownOpen);
                  setLocalityDropdownOpen(false);
                }}
                className="flex items-center gap-2 px-2.5 py-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs hover:border-brand-300 transition-colors focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none"
              >
                <div className="w-7 h-7 rounded-lg bg-brand-600 text-white flex items-center justify-center text-xs font-bold shrink-0">
                  {user.name ? user.name.charAt(0).toUpperCase() : 'U'}
                </div>
                <div className="flex flex-col text-left leading-tight hidden lg:block">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate max-w-[110px]">
                    {user.name}
                  </span>
                  <span className="text-[10px] text-slate-400 uppercase font-semibold">
                    {user.role}
                  </span>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {userDropdownOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setUserDropdownOpen(false)} />
                  <div className="absolute right-0 mt-2 w-52 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl z-50 p-2 space-y-1">
                    <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800 mb-1">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {user.name}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">{user.email}</div>
                      <Badge
                        variant={user.role === 'PROVIDER' ? 'warning' : user.role === 'ADMIN' ? 'destructive' : 'brand'}
                        size="sm"
                        className="mt-1"
                      >
                        {user.role}
                      </Badge>
                    </div>

                    {user.role === 'PROVIDER' && (
                      <Link
                        href="/dashboard/provider"
                        className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <Briefcase className="w-3.5 h-3.5 text-slate-400" />
                        <span>Provider Hub</span>
                      </Link>
                    )}

                    {user.role === 'ADMIN' && (
                      <Link
                        href="/dashboard/admin"
                        className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <Sliders className="w-3.5 h-3.5 text-slate-400" />
                        <span>Admin Panel</span>
                      </Link>
                    )}

                    <Link
                      href="/profile"
                      className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <UserIcon className="w-3.5 h-3.5 text-slate-400" />
                      <span>My Profile</span>
                    </Link>

                    <Link
                      href="/bookings"
                      className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span>My Bookings</span>
                    </Link>

                    <button
                      type="button"
                      onClick={() => {
                        logout();
                        setUserDropdownOpen(false);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="hidden lg:flex items-center gap-2">
              <Link href="/auth/login">
                <Button variant="ghost" size="sm">
                  Sign in
                </Button>
              </Link>
              <Link href="/auth/signup">
                <Button variant="navy" size="sm">
                  Get started
                </Button>
              </Link>
            </div>
          )}

          {/* Mobile Hamburger / Secondary Menu Drawer Button */}
          <button
            type="button"
            aria-expanded={mobileDrawerOpen}
            aria-controls="mobile-navigation-drawer"
            aria-label={mobileDrawerOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => {
              setLocalityDropdownOpen(false);
              setUserDropdownOpen(false);
              setMobileDrawerOpen((prev) => !prev);
            }}
            className="lg:hidden inline-flex items-center justify-center w-9 h-9 min-[375px]:w-10 min-[375px]:h-10 sm:w-11 sm:h-11 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 transition-colors focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none shrink-0"
          >
            {mobileDrawerOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>
      </header>

      {/* Slide-In Mobile Drawer rendered outside backdrop-blur header so fixed positioning covers full viewport */}
      <MobileDrawer
        isOpen={mobileDrawerOpen}
        onClose={closeMobileDrawer}
        currentLocality={currentLocality}
        onOpenLocalityPicker={() => setLocalityDropdownOpen(true)}
      />
    </>
  );
}
