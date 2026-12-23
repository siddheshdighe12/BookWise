'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bell,
  CheckCheck,
  Calendar,
  CheckCircle2,
  XCircle,
  Clock,
  MessageSquare,
  Sparkles,
  Trash2,
  ExternalLink,
} from 'lucide-react';
import { ApiClient } from '@/lib/api';
import { getChatSocket } from '@/lib/socket';
import { useAuthStore } from '@/stores/authStore';
import { InAppNotification } from '@bookwise/shared';

function resolveNotificationLink(link?: string | null): string | null {
  if (!link || typeof link !== 'string') return null;
  const trimmed = link.trim();
  if (!trimmed.startsWith('/')) return null;
  if (
    trimmed === '/bookings/undefined' ||
    trimmed === '/bookings/null' ||
    trimmed.startsWith('/bookings/undefined?') ||
    trimmed.startsWith('/bookings/null?')
  ) {
    return '/bookings';
  }
  return trimmed;
}

export function NotificationBell() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuthStore();
  const [isOpen, setIsOpen] = React.useState(false);
  const [filter, setFilter] = React.useState<'all' | 'unread'>('all');
  const [notifications, setNotifications] = React.useState<InAppNotification[]>([]);
  const [unreadCount, setUnreadCount] = React.useState(0);
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const dropdownRef = React.useRef<HTMLDivElement>(null);

  // Fetch notifications
  const fetchNotifications = React.useCallback(async () => {
    if (!isAuthenticated) return;
    setIsLoading(true);
    setError(null);
    try {
      const res = await ApiClient.get<{
        notifications: InAppNotification[];
        unreadCount: number;
      }>('/notifications?limit=30');

      if (res.success && res.data) {
        setNotifications(res.data.notifications || []);
        setUnreadCount(res.data.unreadCount || 0);
      } else {
        setError(res.error?.message || 'Unable to load notifications.');
      }
    } catch {
      setError('Unable to reach notification service.');
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated]);

  React.useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  // Real-time socket listener for new notifications with deduplication & reconnect sync
  React.useEffect(() => {
    if (!isAuthenticated || !user) return;

    try {
      const socket = getChatSocket();

      const handleNewNotification = (newNotif: InAppNotification) => {
        if (!user || (newNotif.userId && newNotif.userId !== user.id)) {
          return;
        }
        setNotifications((prev) => {
          if (prev.some((n) => n.id === newNotif.id)) {
            return prev;
          }
          if (!newNotif.isRead) {
            setUnreadCount((c) => c + 1);
          }
          return [newNotif, ...prev];
        });
      };

      const handleReconnect = () => {
        fetchNotifications();
      };

      socket.on('new_notification', handleNewNotification);
      socket.on('connect', handleReconnect);

      return () => {
        socket.off('new_notification', handleNewNotification);
        socket.off('connect', handleReconnect);
      };
    } catch (err) {
      console.warn('Socket connection error in notification bell:', err);
    }
  }, [isAuthenticated, user, fetchNotifications]);

  // Click outside to close
  React.useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const handleMarkAllAsRead = async () => {
    try {
      await ApiClient.patch('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error('Failed to mark all notifications as read:', err);
    }
  };

  const handleMarkAsRead = async (notif: InAppNotification) => {
    if (!notif.isRead) {
      try {
        await ApiClient.patch(`/notifications/${notif.id}/read`);
        setNotifications((prev) =>
          prev.map((n) => (n.id === notif.id ? { ...n, isRead: true } : n))
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch (err) {
        console.error('Failed to mark notification as read:', err);
      }
    }

    const targetLink = resolveNotificationLink(notif.link);
    if (targetLink) {
      setIsOpen(false);
      router.push(targetLink);
    }
  };

  const handleDelete = async (e: React.MouseEvent, notifId: string) => {
    e.stopPropagation();
    try {
      await ApiClient.delete(`/notifications/${notifId}`);
      setNotifications((prev) => {
        const item = prev.find((n) => n.id === notifId);
        if (item && !item.isRead) {
          setUnreadCount((c) => Math.max(0, c - 1));
        }
        return prev.filter((n) => n.id !== notifId);
      });
    } catch (err) {
      console.error('Failed to delete notification:', err);
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'booking_created':
        return <Calendar className="w-4 h-4 text-brand-500" />;
      case 'booking_confirmed':
        return <CheckCircle2 className="w-4 h-4 text-emerald-500" />;
      case 'booking_cancelled':
        return <XCircle className="w-4 h-4 text-rose-500" />;
      case 'booking_reminder':
        return <Clock className="w-4 h-4 text-amber-500" />;
      case 'new_message':
        return <MessageSquare className="w-4 h-4 text-sky-500" />;
      default:
        return <Sparkles className="w-4 h-4 text-slate-500" />;
    }
  };

  const formatRelativeTime = (isoDate: string) => {
    const diff = Date.now() - new Date(isoDate).getTime();
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(isoDate).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
  };

  const displayedNotifications = notifications.filter((n) =>
    filter === 'unread' ? !n.isRead : true
  );

  if (!isAuthenticated) return null;

  return (
    <div className="relative shrink-0" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen((prev) => !prev)}
        className="relative inline-flex items-center justify-center w-9 h-9 min-[375px]:w-10 min-[375px]:h-10 lg:w-auto lg:h-auto lg:p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 shrink-0"
        aria-label="View notifications"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute top-0.5 right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] leading-none font-bold text-white shadow-sm ring-2 ring-white dark:ring-slate-950 animate-pulse">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-x-3 top-16 sm:absolute sm:inset-auto sm:right-0 sm:mt-2 sm:w-96 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl z-50 overflow-hidden"
          >
            {/* Header */}
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm text-slate-900 dark:text-white">Notifications</span>
                {unreadCount > 0 && (
                  <span className="bg-brand-50 text-brand-600 dark:bg-brand-950/60 dark:text-brand-400 text-xs font-semibold px-2 py-0.5 rounded-full">
                    {unreadCount} new
                  </span>
                )}
              </div>
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllAsRead}
                  className="text-xs text-brand-600 hover:text-brand-700 dark:text-brand-400 font-semibold flex items-center gap-1 transition-colors"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  Mark all read
                </button>
              )}
            </div>

            {/* Filter Tabs */}
            <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-800/60 bg-slate-50/50 dark:bg-slate-900/50 flex gap-2">
              <button
                onClick={() => setFilter('all')}
                className={`text-xs font-semibold px-2.5 py-1 rounded-lg transition-colors ${
                  filter === 'all'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                All ({notifications.length})
              </button>
              <button
                onClick={() => setFilter('unread')}
                className={`text-xs font-semibold px-2.5 py-1 rounded-lg transition-colors ${
                  filter === 'unread'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                Unread ({unreadCount})
              </button>
            </div>

            {/* Notification Stream */}
            <div className="max-h-[380px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60">
              {isLoading && notifications.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500">
                  Loading notifications...
                </div>
              ) : error && notifications.length === 0 ? (
                <div className="py-10 px-4 text-center">
                  <p className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                    {error}
                  </p>
                  <button
                    type="button"
                    onClick={fetchNotifications}
                    className="mt-2 text-xs font-bold text-brand-600 hover:underline"
                  >
                    Retry
                  </button>
                </div>
              ) : displayedNotifications.length === 0 ? (
                <div className="py-12 text-center">
                  <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto mb-3 text-slate-400">
                    <Bell className="w-5 h-5" />
                  </div>
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1 max-w-[200px] mx-auto">
                    You will receive real-time updates for bookings, chats, and reminders here.
                  </p>
                </div>
              ) : (
                displayedNotifications.map((n) => (
                  <div
                    key={n.id}
                    onClick={() => handleMarkAsRead(n)}
                    className={`p-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer group flex items-start gap-3 relative ${
                      !n.isRead ? 'bg-brand-50/20 dark:bg-brand-950/20' : ''
                    }`}
                  >
                    <div className="mt-0.5 p-2 rounded-xl bg-slate-100 dark:bg-slate-800 shrink-0">
                      {getIcon(n.type)}
                    </div>
                    <div className="flex-1 min-w-0 pr-6">
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                          {n.title}
                        </span>
                        {!n.isRead && (
                          <span className="w-1.5 h-1.5 rounded-full bg-brand-500 shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                        {n.message}
                      </p>
                      <div className="flex items-center gap-2 mt-1.5 text-[11px] text-slate-400">
                        <span>{formatRelativeTime(n.createdAt)}</span>
                        {resolveNotificationLink(n.link) && (
                          <>
                            <span>•</span>
                            <span className="text-brand-600 dark:text-brand-400 font-medium inline-flex items-center gap-0.5">
                              View details <ExternalLink className="w-2.5 h-2.5" />
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={(e) => handleDelete(e, n.id)}
                      className="absolute top-3 right-3 text-slate-300 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-opacity p-1"
                      title="Delete notification"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Footer */}
            <div className="p-2.5 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/70 text-center">
              <Link
                href="/bookings"
                onClick={() => setIsOpen(false)}
                className="text-xs font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400 transition-colors"
              >
                Go to My Bookings Hub &rarr;
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

