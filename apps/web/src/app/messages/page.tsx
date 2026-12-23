'use client';

import * as React from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  MessageSquare,
  Search,
  ArrowLeft,
  Send,
  ShieldCheck,
  Check,
  CheckCheck,
  Clock,
  Sparkles,
  Inbox,
} from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { ThemeToggle } from '@/components/theme-toggle';
import { NotificationBell } from '@/components/notifications/notification-bell';
import { ApiClient } from '@/lib/api';
import { getChatSocket } from '@/lib/socket';
import { useAuthStore } from '@/stores/authStore';
import { ChatMessage, ConversationSummary } from '@bookwise/shared';

const QUICK_REPLIES = [
  'I have arrived at the location',
  'Running 10 mins late due to Mumbai traffic',
  'Please share gate code / landmark',
  'All done, thank you!',
];

function MessagesPageContent() {
  const searchParams = useSearchParams();
  const requestedBookingId = searchParams.get('bookingId');
  const { user, isAuthenticated, isLoading: isAuthLoading, checkSession } = useAuthStore();
  const [conversations, setConversations] = React.useState<ConversationSummary[]>([]);
  const [selectedBookingId, setSelectedBookingId] = React.useState<string | null>(null);
  const [activeMessages, setActiveMessages] = React.useState<ChatMessage[]>([]);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [inputText, setInputText] = React.useState('');
  const [isLoading, setIsLoading] = React.useState(true);
  const [isMessagesLoading, setIsMessagesLoading] = React.useState(false);
  const [conversationsError, setConversationsError] = React.useState<string | null>(null);
  const [messagesError, setMessagesError] = React.useState<string | null>(null);
  const [sendError, setSendError] = React.useState<string | null>(null);
  const [isSocketConnected, setIsSocketConnected] = React.useState(true);
  const [isCounterpartyTyping, setIsCounterpartyTyping] = React.useState(false);
  const messagesEndRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    checkSession();
  }, [checkSession]);

  const loadConversations = React.useCallback(async () => {
    if (!isAuthenticated) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setConversationsError(null);
    try {
      const res = await ApiClient.get<ConversationSummary[]>('/chat/conversations');
      if (res.success && res.data) {
        setConversations(res.data);
        if (requestedBookingId && res.data.some((c) => c.bookingId === requestedBookingId)) {
          setSelectedBookingId(requestedBookingId);
        } else if (res.data.length > 0 && !selectedBookingId) {
          setSelectedBookingId(res.data[0].bookingId);
        }
      } else {
        setConversationsError(res.error?.message || 'Unable to load conversations.');
      }
    } catch {
      setConversationsError('Unable to reach messaging service. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated, selectedBookingId, requestedBookingId]);

  React.useEffect(() => {
    if (!isAuthLoading) {
      loadConversations();
    }
  }, [isAuthLoading, loadConversations]);

  // Load messages for selected booking
  const loadActiveMessages = React.useCallback(async (bookingId: string) => {
    setIsMessagesLoading(true);
    setMessagesError(null);
    try {
      const res = await ApiClient.get<{ messages: ChatMessage[] }>(`/chat/${bookingId}/messages`);
      if (res.success && res.data) {
        setActiveMessages(res.data.messages || []);
        // Mark as read
        ApiClient.patch(`/chat/${bookingId}/read`).catch(() => {});
        setConversations((prev) =>
          prev.map((c) => (c.bookingId === bookingId ? { ...c, unreadCount: 0 } : c))
        );
      } else {
        setMessagesError(res.error?.message || 'Unable to load messages for this booking.');
      }
    } catch {
      setMessagesError('Unable to load messages. Please check your connection.');
    } finally {
      setIsMessagesLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (selectedBookingId) {
      loadActiveMessages(selectedBookingId);
    }
  }, [selectedBookingId, loadActiveMessages]);

  // Socket setup
  React.useEffect(() => {
    if (!isAuthenticated || !selectedBookingId) return;

    let socket: any = null;
    try {
      socket = getChatSocket();
      socket.emit('join_booking', { bookingId: selectedBookingId });

      const handleNewMessage = (msg: ChatMessage) => {
        if (msg.bookingId === selectedBookingId) {
          setActiveMessages((prev) => {
            if (prev.some((m) => m.id === msg.id)) return prev;
            return [...prev, msg];
          });
        }
        // Update conversation preview snippet
        setConversations((prev) =>
          prev.map((c) =>
            c.bookingId === msg.bookingId
              ? {
                  ...c,
                  lastMessage: msg,
                  unreadCount:
                    msg.bookingId === selectedBookingId
                      ? 0
                      : user && msg.receiverId === user.id
                      ? c.unreadCount + 1
                      : c.unreadCount,
                }
              : c
          )
        );
      };

      const handleTyping = (data: { bookingId: string; userId: string; isTyping: boolean }) => {
        if (data.bookingId === selectedBookingId && user && data.userId !== user.id) {
          setIsCounterpartyTyping(data.isTyping);
        }
      };

      const handleMessagesRead = (data: { bookingId: string; readerId: string }) => {
        if (data.bookingId === selectedBookingId && user && data.readerId !== user.id) {
          setActiveMessages((prev) =>
            prev.map((m) => (m.senderId === user.id ? { ...m, isRead: true } : m))
          );
        }
      };

      const handleConnect = () => {
        setIsSocketConnected(true);
        socket.emit('join_booking', { bookingId: selectedBookingId });
        loadActiveMessages(selectedBookingId);
      };

      const handleDisconnect = () => {
        setIsSocketConnected(false);
      };

      socket.on('new_message', handleNewMessage);
      socket.on('typing', handleTyping);
      socket.on('messages_read', handleMessagesRead);
      socket.on('connect', handleConnect);
      socket.on('disconnect', handleDisconnect);
      socket.on('connect_error', handleDisconnect);

      return () => {
        socket.emit('leave_booking', { bookingId: selectedBookingId });
        socket.off('new_message', handleNewMessage);
        socket.off('typing', handleTyping);
        socket.off('messages_read', handleMessagesRead);
        socket.off('connect', handleConnect);
        socket.off('disconnect', handleDisconnect);
        socket.off('connect_error', handleDisconnect);
      };
    } catch (e) {}
  }, [isAuthenticated, selectedBookingId, user, loadActiveMessages]);

  React.useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeMessages, isCounterpartyTyping]);

  const handleSendMessage = async (customContent?: string) => {
    const text = (customContent || inputText).trim();
    if (!text || !selectedBookingId) return;

    const previousInput = inputText;
    setSendError(null);
    setInputText('');

    try {
      const res = await ApiClient.post<ChatMessage>(`/chat/${selectedBookingId}/messages`, {
        content: text,
      });

      if (res.success && res.data) {
        const msg = res.data;
        setActiveMessages((prev) => {
          if (prev.some((m) => m.id === msg.id)) return prev;
          return [...prev, msg];
        });
        setConversations((prev) =>
          prev.map((c) =>
            c.bookingId === selectedBookingId ? { ...c, lastMessage: msg } : c
          )
        );
      } else {
        if (!customContent) setInputText(previousInput);
        setSendError(res.error?.message || 'Unable to send message.');
      }
    } catch {
      if (!customContent) setInputText(previousInput);
      setSendError('Message could not be sent. Please check your connection and retry.');
    }
  };

  const selectedConversation = conversations.find((c) => c.bookingId === selectedBookingId);

  const filteredConversations = conversations.filter(
    (c) =>
      c.otherUser.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.serviceTitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.bookingNumber.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col overflow-x-clip">
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 glass-nav border-b border-slate-200/60 dark:border-slate-800/60">
        <div className="max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Logo size="sm" className="sm:hidden shrink-0" />
            <Logo size="md" className="hidden sm:flex shrink-0" />
            <span className="text-xs font-bold text-slate-400 uppercase tracking-widest hidden sm:inline truncate">
              Messages Hub
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <Link
              href="/bookings"
              className="hidden sm:inline-block text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-brand-600 transition-colors whitespace-nowrap"
            >
              My Bookings
            </Link>
            <Link
              href="/providers"
              className="hidden sm:inline-block text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-brand-600 transition-colors whitespace-nowrap"
            >
              Find Services
            </Link>
            <NotificationBell />
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Split-View Layout */}
      <div className="flex-1 max-w-7xl w-full mx-auto p-2.5 sm:p-6 flex gap-6 h-[calc(100dvh-4rem)] pb-[calc(4.5rem+env(safe-area-inset-bottom,0px))] lg:pb-6">
        {/* Left Conversations Sidebar */}
        <div
          className={`w-full md:w-80 lg:w-96 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden shadow-xs ${
            selectedBookingId ? 'hidden md:flex' : 'flex'
          }`}
        >
          {/* Search Header */}
          <div className="p-4 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white mb-3">
              Conversations
            </h2>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search messages or bookings..."
                className="w-full bg-slate-100 dark:bg-slate-800 pl-9 pr-4 py-2 rounded-xl text-base sm:text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500/20 min-h-[40px] touch-manipulation"
              />
            </div>
          </div>

          {/* Conversations List */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60">
            {isLoading ? (
              <div className="p-8 text-center text-xs text-slate-400">Loading chats...</div>
            ) : !isAuthenticated && !isAuthLoading ? (
              <div className="p-8 text-center">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Please sign in to view your messages
                </p>
                <Link
                  href="/auth/login?redirect=/messages"
                  className="inline-block mt-3 px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold"
                >
                  Sign In
                </Link>
              </div>
            ) : conversationsError ? (
              <div className="p-8 text-center">
                <p className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                  {conversationsError}
                </p>
                <button
                  type="button"
                  onClick={loadConversations}
                  className="mt-2 text-xs font-bold text-brand-600 hover:underline"
                >
                  Retry
                </button>
              </div>
            ) : filteredConversations.length === 0 ? (
              <div className="p-8 text-center">
                <Inbox className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  No conversations yet
                </p>
                <p className="text-[11px] text-slate-400 mt-1">
                  Book a service to chat directly with verified local providers.
                </p>
              </div>
            ) : (
              filteredConversations.map((conv) => {
                const isSelected = conv.bookingId === selectedBookingId;
                return (
                  <div
                    key={conv.bookingId}
                    onClick={() => setSelectedBookingId(conv.bookingId)}
                    className={`p-4 cursor-pointer transition-colors flex items-start gap-3 relative ${
                      isSelected
                        ? 'bg-brand-50/60 dark:bg-brand-950/40 border-l-4 border-brand-600'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="w-11 h-11 rounded-2xl bg-brand-600 text-white flex items-center justify-center font-bold text-sm shrink-0 shadow-xs">
                      {conv.otherUser.name.charAt(0)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-xs text-slate-900 dark:text-white truncate">
                          {conv.otherUser.name}
                        </span>
                        {conv.lastMessage && (
                          <span className="text-[10px] text-slate-400 shrink-0">
                            {new Date(conv.lastMessage.createdAt).toLocaleTimeString('en-IN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate mb-1">
                        {conv.serviceTitle} • #{conv.bookingNumber}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                        {conv.lastMessage?.content || (
                          <span className="italic text-slate-400">No messages yet</span>
                        )}
                      </p>
                    </div>
                    {conv.unreadCount > 0 && (
                      <span className="w-5 h-5 rounded-full bg-brand-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                        {conv.unreadCount}
                      </span>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Active Chat Pane */}
        <div
          className={`flex-1 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden shadow-xs ${
            !selectedBookingId ? 'hidden md:flex' : 'flex'
          }`}
        >
          {selectedConversation ? (
            <>
              {/* Active Conversation Header */}
              <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/50">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedBookingId(null)}
                    aria-label="Back to conversations"
                    className="md:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <div className="w-10 h-10 rounded-2xl bg-brand-600 text-white flex items-center justify-center font-bold text-sm">
                    {selectedConversation.otherUser.name.charAt(0)}
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                        {selectedConversation.otherUser.name}
                      </h3>
                      <ShieldCheck className="w-4 h-4 text-brand-600" />
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-sm">
                      {selectedConversation.serviceTitle} • #{selectedConversation.bookingNumber}
                    </p>
                  </div>
                </div>

                {selectedConversation.bookingId && (
                  <Link
                    href={`/bookings/${selectedConversation.bookingId}`}
                    className="text-xs font-semibold text-brand-600 hover:text-brand-700 bg-brand-50 dark:bg-brand-950/60 px-3 py-1.5 rounded-xl border border-brand-200/50 dark:border-brand-800/50"
                  >
                    View Booking
                  </Link>
                )}
              </div>

              {/* Message Thread */}
              <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-slate-50/30 dark:bg-slate-950/30">
                {isMessagesLoading ? (
                  <div className="flex items-center justify-center h-full text-xs text-slate-400 gap-2">
                    <Clock className="w-4 h-4 animate-spin text-brand-600" />
                    Loading messages...
                  </div>
                ) : activeMessages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-center p-6">
                    <div className="w-12 h-12 rounded-2xl bg-brand-50 dark:bg-brand-950/60 text-brand-600 flex items-center justify-center mb-3">
                      <MessageSquare className="w-6 h-6" />
                    </div>
                    <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                      Start the conversation
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mt-1">
                      Directly message {selectedConversation.otherUser.name} for timing updates or address details.
                    </p>
                  </div>
                ) : (
                  activeMessages.map((msg) => {
                    const isMine = user && msg.senderId === user.id;
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[75%] px-4 py-2.5 rounded-2xl text-xs sm:text-sm leading-relaxed shadow-xs ${
                            isMine
                              ? 'bg-brand-600 text-white rounded-br-xs'
                              : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700/60 rounded-bl-xs'
                          }`}
                        >
                          <p className="break-words">{msg.content}</p>
                          <div
                            className={`flex items-center justify-end gap-1 mt-1 text-[10px] ${
                              isMine ? 'text-brand-200' : 'text-slate-400'
                            }`}
                          >
                            <span>
                              {new Date(msg.createdAt).toLocaleTimeString('en-IN', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                            {isMine && (
                              <span>
                                {msg.isRead ? (
                                  <CheckCheck className="w-3.5 h-3.5 text-sky-200 inline" />
                                ) : (
                                  <Check className="w-3.5 h-3.5 inline" />
                                )}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}

                {isCounterpartyTyping && (
                  <div className="flex items-center gap-1.5 text-xs text-slate-400 italic px-2">
                    <div className="flex gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce" />
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce"
                        style={{ animationDelay: '0.2s' }}
                      />
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce"
                        style={{ animationDelay: '0.4s' }}
                      />
                    </div>
                    <span>{selectedConversation.otherUser.name} is typing...</span>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Quick Reply Chips */}
              <div className="px-3 py-2 border-t border-slate-100 dark:border-slate-800/80 bg-white dark:bg-slate-900 flex gap-1.5 overflow-x-auto no-scrollbar">
                {QUICK_REPLIES.map((reply, i) => (
                  <button
                    key={i}
                    onClick={() => handleSendMessage(reply)}
                    className="shrink-0 text-[11px] font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-brand-50 hover:text-brand-600 dark:hover:bg-brand-950/60 dark:hover:text-brand-400 px-2.5 py-1 rounded-xl transition-colors border border-slate-200/50 dark:border-slate-700/50 flex items-center gap-1"
                  >
                    <Sparkles className="w-3 h-3 text-brand-500" />
                    <span>{reply}</span>
                  </button>
                ))}
              </div>

              {/* Reconnection / Error Banners */}
              {!isSocketConnected && (
                <div className="px-4 py-1.5 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-900/50 text-[11px] font-semibold text-amber-700 dark:text-amber-300 text-center">
                  Reconnecting live chat... Messages can still be sent via secure API.
                </div>
              )}
              {messagesError && (
                <div className="px-4 py-2 bg-rose-50 dark:bg-rose-950/40 border-b border-rose-200 dark:border-rose-900/50 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between">
                  <span>{messagesError}</span>
                  <button
                    type="button"
                    onClick={() => selectedBookingId && loadActiveMessages(selectedBookingId)}
                    className="font-bold underline"
                  >
                    Retry
                  </button>
                </div>
              )}
              {sendError && (
                <div className="px-4 py-1.5 bg-rose-50 dark:bg-rose-950/40 border-t border-rose-200 dark:border-rose-900/50 text-xs text-rose-700 dark:text-rose-300">
                  {sendError}
                </div>
              )}

              {/* Chat Input */}
              <div className="p-3 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-2">
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSendMessage();
                    }
                  }}
                  placeholder={`Message ${selectedConversation.otherUser.name}...`}
                  className="flex-1 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white text-base sm:text-sm px-4 py-2.5 rounded-xl border border-transparent focus:border-brand-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none transition-all placeholder:text-slate-400 touch-manipulation min-h-[44px]"
                />
                <button
                  type="button"
                  onClick={() => handleSendMessage()}
                  disabled={!inputText.trim()}
                  aria-label="Send message"
                  className="min-w-[44px] min-h-[44px] p-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white font-semibold transition-all shadow-md shadow-brand-500/20 flex items-center justify-center touch-manipulation"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <div className="w-16 h-16 rounded-3xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 mb-3">
                <MessageSquare className="w-8 h-8" />
              </div>
              <h3 className="font-bold text-sm text-slate-700 dark:text-slate-300">
                Select a conversation
              </h3>
              <p className="text-xs text-slate-400 max-w-xs mt-1">
                Choose a booking from the left list to review appointment messages or send updates.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function MessagesPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center text-xs text-slate-500">
          Loading messages...
        </div>
      }
    >
      <MessagesPageContent />
    </React.Suspense>
  );
}

