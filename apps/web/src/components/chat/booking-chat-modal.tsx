'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Send,
  Check,
  CheckCheck,
  MessageSquare,
  ShieldCheck,
  Clock,
  Sparkles,
} from 'lucide-react';
import { ApiClient } from '@/lib/api';
import { getChatSocket } from '@/lib/socket';
import { useAuthStore } from '@/stores/authStore';
import { ChatMessage } from '@bookwise/shared';

interface BookingChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  bookingId: string;
  bookingNumber: string;
  counterpartyName: string;
  serviceTitle: string;
}

const QUICK_REPLIES = [
  'I have arrived at the location',
  'Running 10 mins late due to Mumbai traffic',
  'Please share gate code / landmark',
  'All done, thank you!',
];

export function BookingChatModal({
  isOpen,
  onClose,
  bookingId,
  bookingNumber,
  counterpartyName,
  serviceTitle,
}: BookingChatModalProps) {
  const { user } = useAuthStore();
  const [messages, setMessages] = React.useState<ChatMessage[]>([]);
  const [inputContent, setInputContent] = React.useState('');
  const [isLoading, setIsLoading] = React.useState(true);
  const [isSending, setIsSending] = React.useState(false);
  const [isCounterpartyTyping, setIsCounterpartyTyping] = React.useState(false);
  const messagesEndRef = React.useRef<HTMLDivElement>(null);
  const typingTimeoutRef = React.useRef<NodeJS.Timeout | null>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Load message history
  const loadMessages = React.useCallback(async () => {
    if (!bookingId) return;
    setIsLoading(true);
    try {
      const res = await ApiClient.get<{ messages: ChatMessage[] }>(
        `/chat/${bookingId}/messages`
      );
      if (res.success && res.data) {
        setMessages(res.data.messages || []);
        // Mark as read
        ApiClient.patch(`/chat/${bookingId}/read`).catch(() => {});
      }
    } catch (err) {
      console.error('Failed to load chat history:', err);
    } finally {
      setIsLoading(false);
    }
  }, [bookingId]);

  // Socket connection & room listeners
  React.useEffect(() => {
    if (!isOpen || !bookingId) return;

    loadMessages();

    let socket: any = null;
    try {
      socket = getChatSocket();
      socket.emit('join_booking', { bookingId });

      // Incoming message
      const handleNewMessage = (msg: ChatMessage) => {
        if (msg.bookingId === bookingId) {
          setMessages((prev) => {
            if (prev.some((m) => m.id === msg.id)) return prev;
            return [...prev, msg];
          });
          // Mark as read if from other user
          if (user && msg.receiverId === user.id) {
            socket.emit('mark_read', { bookingId });
            ApiClient.patch(`/chat/${bookingId}/read`).catch(() => {});
          }
        }
      };

      // Typing indicator
      const handleTyping = (data: { bookingId: string; userId: string; isTyping: boolean }) => {
        if (data.bookingId === bookingId && user && data.userId !== user.id) {
          setIsCounterpartyTyping(data.isTyping);
        }
      };

      // Messages read indicator
      const handleMessagesRead = (data: { bookingId: string; readerId: string }) => {
        if (data.bookingId === bookingId && user && data.readerId !== user.id) {
          setMessages((prev) =>
            prev.map((m) => (m.senderId === user.id ? { ...m, isRead: true } : m))
          );
        }
      };

      socket.on('new_message', handleNewMessage);
      socket.on('typing', handleTyping);
      socket.on('messages_read', handleMessagesRead);

      return () => {
        socket.emit('leave_booking', { bookingId });
        socket.off('new_message', handleNewMessage);
        socket.off('typing', handleTyping);
        socket.off('messages_read', handleMessagesRead);
      };
    } catch (err) {
      console.warn('Socket unavailable, using REST fallback:', err);
    }
  }, [isOpen, bookingId, loadMessages, user]);

  React.useEffect(() => {
    scrollToBottom();
  }, [messages, isCounterpartyTyping]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputContent(e.target.value);

    // Emit typing indicator
    try {
      const socket = getChatSocket();
      socket.emit('typing', { bookingId, isTyping: true });

      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        socket.emit('typing', { bookingId, isTyping: false });
      }, 2000);
    } catch (e) {}
  };

  const handleSendMessage = async (contentToSend?: string) => {
    const text = (contentToSend || inputContent).trim();
    if (!text || isSending || !bookingId) return;

    setIsSending(true);
    setInputContent('');

    // Stop typing
    try {
      const socket = getChatSocket();
      socket.emit('typing', { bookingId, isTyping: false });
    } catch (e) {}

    try {
      // Send via REST (which also broadcasts to Socket)
      const res = await ApiClient.post<ChatMessage>(`/chat/${bookingId}/messages`, {
        content: text,
      });

      if (res.success && res.data) {
        const newMsg = res.data;
        setMessages((prev) => {
          if (prev.some((m) => m.id === newMsg.id)) return prev;
          return [...prev, newMsg];
        });
      }
    } catch (err) {
      console.error('Failed to send message:', err);
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const formatMessageTime = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return d.toLocaleTimeString('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#0E1624]/70 backdrop-blur-xs">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 10 }}
        className="w-full max-w-lg bg-white dark:bg-[#141F30] rounded-2xl sm:rounded-3xl shadow-elevation-2 border border-[#E6E8EB] dark:border-[#1E2B40] flex flex-col h-[600px] max-h-[85vh] sm:max-h-[90vh] overflow-hidden pb-safe"
      >
        {/* Header */}
        <div className="p-4 border-b border-[#E6E8EB] dark:border-[#1E2B40] flex items-center justify-between bg-[#F8F6F1]/70 dark:bg-[#0E1624]/70">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#17243A] dark:bg-[#E9A23B] text-[#F8F6F1] dark:text-[#17243A] flex items-center justify-center font-bold text-sm">
              {counterpartyName.charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h3 className="font-bold text-sm text-[#17243A] dark:text-[#F8F6F1]">
                  {counterpartyName}
                </h3>
                <ShieldCheck className="w-3.5 h-3.5 text-[#25845A]" />
              </div>
              <p className="text-xs text-[#64748B] dark:text-[#82978A] truncate max-w-[240px]">
                {serviceTitle} • #{bookingNumber}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center p-2 rounded-xl text-[#64748B] hover:text-[#17243A] dark:text-[#82978A] dark:hover:text-[#F8F6F1] hover:bg-[#17243A]/5 dark:hover:bg-white/10 transition-colors touch-manipulation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Message Thread */}
        <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-[#F8F6F1]/50 dark:bg-[#0E1624]/40">
          {isLoading ? (
            <div className="flex items-center justify-center h-full text-xs text-[#64748B] gap-2">
              <Clock className="w-4 h-4 animate-spin text-[#17243A] dark:text-[#E9A23B]" />
              Loading conversation...
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center p-6">
              <div className="w-12 h-12 rounded-2xl bg-[#17243A]/5 dark:bg-white/10 text-[#17243A] dark:text-[#E9A23B] flex items-center justify-center mb-3">
                <MessageSquare className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-[#17243A] dark:text-[#F8F6F1]">
                Direct Appointment Chat
              </p>
              <p className="text-xs text-[#64748B] dark:text-[#82978A] max-w-xs mt-1">
                Coordinate gate entry, location landmarks, or timing updates directly with {counterpartyName}.
              </p>
            </div>
          ) : (
            messages.map((m) => {
              const isMine = user && m.senderId === user.id;
              return (
                <div
                  key={m.id}
                  className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[78%] px-4 py-2.5 rounded-2xl text-xs sm:text-sm leading-relaxed shadow-xs ${
                      isMine
                        ? 'bg-[#17243A] text-[#F8F6F1] rounded-br-xs'
                        : 'bg-white dark:bg-[#0E1624] text-[#17243A] dark:text-[#F8F6F1] border border-[#E6E8EB] dark:border-[#1E2B40] rounded-bl-xs'
                    }`}
                  >
                    <p className="break-words">{m.content}</p>
                    <div
                      className={`flex items-center justify-end gap-1 mt-1 text-[10px] tabular-nums ${
                        isMine ? 'text-[#F8F6F1]/70' : 'text-[#64748B] dark:text-[#82978A]'
                      }`}
                    >
                      <span>{formatMessageTime(m.createdAt)}</span>
                      {isMine && (
                        <span>
                          {m.isRead ? (
                            <CheckCheck className="w-3.5 h-3.5 text-[#E9A23B] inline" />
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
            <div className="flex items-center gap-1.5 text-xs text-[#64748B] italic px-2">
              <div className="flex gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[#82978A] animate-bounce" />
                <span
                  className="w-1.5 h-1.5 rounded-full bg-[#82978A] animate-bounce"
                  style={{ animationDelay: '0.2s' }}
                />
                <span
                  className="w-1.5 h-1.5 rounded-full bg-[#82978A] animate-bounce"
                  style={{ animationDelay: '0.4s' }}
                />
              </div>
              <span>{counterpartyName} is typing...</span>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Quick Reply Chips */}
        <div className="px-3 py-2 border-t border-[#E6E8EB] dark:border-[#1E2B40] bg-white dark:bg-[#141F30] flex gap-1.5 overflow-x-auto no-scrollbar">
          {QUICK_REPLIES.map((reply, i) => (
            <button
              key={i}
              onClick={() => handleSendMessage(reply)}
              className="shrink-0 text-[11px] font-medium text-[#17243A] dark:text-[#F8F6F1] bg-[#F8F6F1] dark:bg-[#0E1624] hover:border-[#17243A] dark:hover:border-[#E9A23B] px-2.5 py-1.5 rounded-xl transition-colors border border-[#E6E8EB] dark:border-[#1E2B40] flex items-center gap-1 touch-manipulation min-h-[36px]"
            >
              <Sparkles className="w-3 h-3 text-[#E9A23B]" />
              <span>{reply}</span>
            </button>
          ))}
        </div>

        {/* Input Box */}
        <div className="p-3 border-t border-[#E6E8EB] dark:border-[#1E2B40] bg-white dark:bg-[#141F30] flex items-center gap-2">
          <input
            type="text"
            value={inputContent}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            placeholder={`Message ${counterpartyName}...`}
            className="flex-1 bg-[#F8F6F1] dark:bg-[#0E1624] text-[#17243A] dark:text-[#F8F6F1] text-base sm:text-sm px-4 py-2.5 rounded-xl border border-[#E6E8EB] dark:border-[#1E2B40] focus:border-[#17243A] dark:focus:border-[#E9A23B] focus:outline-none transition-all placeholder:text-[#94A3B8] min-h-[44px] touch-manipulation"
          />
          <button
            onClick={() => handleSendMessage()}
            disabled={!inputContent.trim() || isSending}
            className="min-w-[44px] min-h-[44px] p-2.5 rounded-xl bg-[#E9A23B] hover:bg-[#D68E28] disabled:opacity-50 text-[#17243A] font-semibold transition-all shadow-sm flex items-center justify-center touch-manipulation"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </motion.div>
    </div>
  );
}

