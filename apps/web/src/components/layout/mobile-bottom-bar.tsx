'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Home,
  Search,
  HelpCircle,
  Calendar,
  MessageSquare,
  User,
  LayoutDashboard,
  Clock,
  Sliders,
  Briefcase,
  Star,
  Users,
  MoreHorizontal,
} from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { ApiClient } from '@/lib/api';

interface BottomBarTab {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  exact?: boolean;
  hasBadge?: boolean;
}

export function MobileBottomBar() {
  const pathname = usePathname();
  const { user, isAuthenticated } = useAuthStore();
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [isVisible, setIsVisible] = useState<boolean>(true);
  const [lastScrollY, setLastScrollY] = useState<number>(0);

  // Suppress bottom bar on checkout, confirmation, auth, or provider detail pages
  const isExcludedRoute =
    pathname?.startsWith('/auth/') ||
    pathname?.startsWith('/bookings/checkout') ||
    pathname?.startsWith('/bookings/confirmation') ||
    (pathname?.startsWith('/providers/') && pathname !== '/providers');

  // Fetch unread notification / message count for live badge
  useEffect(() => {
    if (!isAuthenticated) return;
    let isMounted = true;
    async function checkUnread() {
      try {
        const res = await ApiClient.get<{ unreadCount: number }>('/notifications?limit=1');
        if (isMounted && res.success && res.data) {
          setUnreadCount(res.data.unreadCount || 0);
        }
      } catch {
        // graceful offline fallback
      }
    }
    checkUnread();
    return () => {
      isMounted = false;
    };
  }, [isAuthenticated, pathname]);

  // Scroll direction detection (hide on scroll down, show on scroll up)
  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      if (currentScrollY > 70) {
        if (currentScrollY > lastScrollY + 5) {
          setIsVisible(false); // scrolling down
        } else if (currentScrollY < lastScrollY - 5) {
          setIsVisible(true); // scrolling up
        }
      } else {
        setIsVisible(true); // at top
      }
      setLastScrollY(currentScrollY);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [lastScrollY]);

  if (isExcludedRoute) {
    return null;
  }

  // 4 Role-Aware Tab Configurations
  const getTabs = (): BottomBarTab[] => {
    if (!isAuthenticated || !user) {
      return [
        { href: '/', label: 'Home', icon: Home, exact: true },
        { href: '/providers', label: 'Search', icon: Search },
        { href: '/#how-it-works', label: 'How it works', icon: HelpCircle },
        { href: '/auth/login', label: 'Sign In', icon: User },
      ];
    }

    if (user.role === 'ADMIN') {
      return [
        { href: '/dashboard/admin', label: 'Overview', icon: Sliders, exact: false },
        { href: '/providers', label: 'Providers', icon: Briefcase, exact: false },
        { href: '/bookings', label: 'Bookings', icon: Calendar, exact: false },
        { href: '/messages', label: 'Messages', icon: MessageSquare, exact: false, hasBadge: unreadCount > 0 },
        { href: '/profile', label: 'Profile', icon: User, exact: false },
      ];
    }

    if (user.role === 'PROVIDER') {
      return [
        { href: '/dashboard/provider', label: 'Dashboard', icon: LayoutDashboard, exact: false },
        { href: '/bookings', label: 'Bookings', icon: Calendar, exact: false },
        { href: '/messages', label: 'Messages', icon: MessageSquare, exact: false, hasBadge: unreadCount > 0 },
        { href: '/providers', label: 'Explore', icon: Search, exact: false },
      ];
    }

    // Default: Customer
    return [
      { href: '/', label: 'Home', icon: Home, exact: true },
      { href: '/providers', label: 'Search', icon: Search, exact: false },
      { href: '/bookings', label: 'Bookings', icon: Calendar, exact: false },
      { href: '/messages', label: 'Messages', icon: MessageSquare, exact: false, hasBadge: unreadCount > 0 },
      { href: '/profile', label: 'Profile', icon: User, exact: false },
    ];
  };

  const tabs = getTabs();

  const activeTabHref = (() => {
    if (!pathname) return null;
    let bestHref: string | null = null;
    for (const tab of tabs) {
      if (tab.href.startsWith('/#')) continue;
      const matches = tab.exact
        ? pathname === tab.href
        : pathname === tab.href || (tab.href !== '/' && pathname.startsWith(`${tab.href}/`));
      if (matches && (!bestHref || tab.href.length > bestHref.length)) {
        bestHref = tab.href;
      }
    }
    return bestHref;
  })();

  return (
    <nav
      aria-label="Mobile Bottom Navigation"
      style={{
        transform: isVisible ? 'translateY(0%)' : 'translateY(115%)',
        transition: 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
      }}
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#F8F6F1]/95 dark:bg-[#0D1522]/95 backdrop-blur-xl border-t border-[#E6E8EB] dark:border-[#233B5D] px-1.5 sm:px-2 pt-1 pb-[max(env(safe-area-inset-bottom),0.5rem)] shadow-[0_-4px_20px_rgba(23,36,58,0.08)]"
    >
      <div className="flex items-center justify-around max-w-md mx-auto gap-0.5">
        {tabs.map((tab) => {
          const isActive = activeTabHref === tab.href;

          const IconComponent = tab.icon;

          return (
            <Link
              key={tab.label}
              href={tab.href}
              className={`relative flex-1 min-w-0 flex flex-col items-center justify-center min-h-[48px] px-1 sm:px-2 py-1 rounded-2xl transition-all select-none ${
                isActive
                  ? 'text-[#17243A] dark:text-[#E9A23B] font-extrabold'
                  : 'text-[#566173] dark:text-[#A9B4C6] hover:text-[#17243A] dark:hover:text-white font-medium'
              }`}
            >
              <div className="relative flex items-center justify-center">
                <IconComponent
                  className={`w-5 h-5 transition-transform duration-200 ${
                    isActive ? 'scale-110 stroke-[2.5px]' : 'scale-100 stroke-[1.8px]'
                  }`}
                />

                {/* Live Unread Badge */}
                {tab.hasBadge && (
                  <span className="absolute -top-1 -right-1.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[#17243A] dark:bg-[#E9A23B] px-1 text-[9px] font-bold text-white dark:text-[#17243A] ring-2 ring-[#F8F6F1] dark:ring-[#0D1522] animate-pulse">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </div>

              <span className="text-[10px] mt-1 tracking-tight leading-none truncate max-w-[64px]">
                {tab.label}
              </span>

              {/* Animated Tab Indicator */}
              {isActive && (
                <motion.div
                  layoutId="mobileActiveTabIndicator"
                  className="absolute -bottom-0.5 w-6 h-1 rounded-full bg-[#17243A] dark:bg-[#E9A23B]"
                  transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                />
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
