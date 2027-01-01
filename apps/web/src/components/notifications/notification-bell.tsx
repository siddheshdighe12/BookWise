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
        className="relative inline-flex items-center justify-center w-9 h-9 min-[375px]:w-10 min-[375px]:h-10 lg:w-auto lg:h-auto lg:p-2 rounded-xl text-[#17243A] dark:text-[#F8F6F1] hover:bg-[#17243A]/5 dark:hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E9A23B] shrink-0"
        aria-label="View notifications"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute top-0.5 right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#E9A23B] px-1 text-[10px] leading-none font-bold text-[#17243A] shadow-sm ring-2 ring-white dark:ring-[#0E1624] animate-pulse">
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
            className="fixed inset-x-3 top-16 sm:absolute sm:inset-auto sm:right-0 sm:mt-2 sm:w-96 rounded-2xl bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#1E2B40] shadow-elevation-2 z-50 overflow-hidden"
          >
            {/* Header */}
            <div className="p-4 border-b border-[#E6E8EB] dark:border-[#1E2B40] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm text-[#17243A] dark:text-[#F8F6F1]">Notifications</span>
                {unreadCount > 0 && (
                  <span className="bg-[#E9A23B]/20 text-[#9A5E08] dark:text-[#E9A23B] text-xs font-semibold px-2 py-0.5 rounded-full tabular-nums">
                    {unreadCount} new
                  </span>
                )}
              </div>
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllAsRead}
                  className="text-xs text-[#17243A] hover:underline dark:text-[#E9A23B] font-semibold flex items-center gap-1 transition-colors"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  Mark all read
                </button>
              )}
            </div>

            {/* Filter Tabs */}
            <div className="px-4 py-2 border-b border-[#E6E8EB] dark:border-[#1E2B40] bg-[#F8F6F1]/70 dark:bg-[#0E1624]/60 flex gap-2">
              <button
                onClick={() => setFilter('all')}
                className={`text-xs font-semibold px-2.5 py-1 rounded-lg transition-colors ${
                  filter === 'all'
                    ? 'bg-white dark:bg-[#141F30] text-[#17243A] dark:text-[#F8F6F1] shadow-xs border border-[#E6E8EB] dark:border-[#1E2B40]'
                    : 'text-[#64748B] hover:text-[#17243A] dark:text-[#82978A] dark:hover:text-[#F8F6F1]'
                }`}
              >
                All ({notifications.length})
              </button>
              <button
                onClick={() => setFilter('unread')}
                className={`text-xs font-semibold px-2.5 py-1 rounded-lg transition-colors ${
                  filter === 'unread'
                    ? 'bg-white dark:bg-[#141F30] text-[#17243A] dark:text-[#F8F6F1] shadow-xs border border-[#E6E8EB] dark:border-[#1E2B40]'
                    : 'text-[#64748B] hover:text-[#17243A] dark:text-[#82978A] dark:hover:text-[#F8F6F1]'
                }`}
              >
                Unread ({unreadCount})
              </button>
            </div>

            {/* Notification Stream */}
            <div className="max-h-[380px] overflow-y-auto divide-y divide-[#E6E8EB] dark:divide-[#1E2B40]">
              {isLoading && notifications.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#64748B] dark:text-[#82978A]">
                  Loading notifications...
                </div>
              ) : error && notifications.length === 0 ? (
                <div className="py-10 px-4 text-center">
                  <p className="text-xs font-semibold text-[#9A5E08] dark:text-[#E9A23B]">
                    {error}
                  </p>
                  <button
                    type="button"
                    onClick={fetchNotifications}
                    className="mt-2 text-xs font-bold text-[#17243A] dark:text-[#E9A23B] hover:underline"
                  >
                    Retry
                  </button>
                </div>
              ) : displayedNotifications.length === 0 ? (
                <div className="py-12 text-center">
                  <div className="w-10 h-10 rounded-full bg-[#F8F6F1] dark:bg-[#0E1624] border border-[#E6E8EB] dark:border-[#1E2B40] flex items-center justify-center mx-auto mb-3 text-[#82978A]">
                    <Bell className="w-5 h-5" />
                  </div>
                  <p className="text-xs font-semibold text-[#17243A] dark:text-[#F8F6F1]">
                    {filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
                  </p>
                  <p className="text-[11px] text-[#64748B] dark:text-[#82978A] mt-1 max-w-[200px] mx-auto">
                    You will receive real-time updates for bookings, chats, and reminders here.
                  </p>
                </div>
              ) : (
                displayedNotifications.map((n) => (
                  <div
                    key={n.id}
                    onClick={() => handleMarkAsRead(n)}
                    className={`p-3.5 hover:bg-[#F8F6F1]/70 dark:hover:bg-[#0E1624]/60 transition-colors cursor-pointer group flex items-start gap-3 relative ${
                      !n.isRead ? 'bg-[#E9A23B]/5' : ''
                    }`}
                  >
                    <div className="mt-0.5 p-2 rounded-xl bg-[#F8F6F1] dark:bg-[#0E1624] border border-[#E6E8EB] dark:border-[#1E2B40] shrink-0">
                      {getIcon(n.type)}
                    </div>
                    <div className="flex-1 min-w-0 pr-6">
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <span className="text-xs font-bold text-[#17243A] dark:text-[#F8F6F1] truncate">
                          {n.title}
                        </span>
                        {!n.isRead && (
                          <span className="w-1.5 h-1.5 rounded-full bg-[#E9A23B] shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-[#475569] dark:text-[#CBD5E1] line-clamp-2 leading-relaxed">
                        {n.message}
                      </p>
                      <div className="flex items-center gap-2 mt-1.5 text-[11px] text-[#64748B] dark:text-[#82978A]">
                        <span>{formatRelativeTime(n.createdAt)}</span>
                        {resolveNotificationLink(n.link) && (
                          <>
                            <span>•</span>
                            <span className="text-[#17243A] dark:text-[#E9A23B] font-medium inline-flex items-center gap-0.5">
                              View details <ExternalLink className="w-2.5 h-2.5" />
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={(e) => handleDelete(e, n.id)}
                      className="absolute top-3 right-3 text-[#94A3B8] hover:text-[#C94C4C] opacity-0 group-hover:opacity-100 transition-opacity p-1"
                      title="Delete notification"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Footer */}
            <div className="p-2.5 border-t border-[#E6E8EB] dark:border-[#1E2B40] bg-[#F8F6F1]/70 dark:bg-[#0E1624]/60 text-center">
              <Link
                href="/bookings"
                onClick={() => setIsOpen(false)}
                className="text-xs font-semibold text-[#17243A] hover:underline dark:text-[#E9A23B] transition-colors"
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

