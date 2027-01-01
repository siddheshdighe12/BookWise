'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Calendar as CalendarIcon,
  Clock,
  Sun,
  Sunset,
  Moon,
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiClient } from '@/lib/api';
import { getIstDateString } from '@/lib/dateTime';
import { DayAvailability, TimeSlot } from '@bookwise/shared';

interface SlotPickerProps {
  providerId: string;
  provider?: { id?: string };
  selectedServiceId?: string;
  serviceDurationMinutes?: number;
  onSelectSlot: (slot: TimeSlot, dateStr: string) => void;
  selectedSlot?: TimeSlot | null;
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function SlotPicker({
  providerId,
  selectedServiceId,
  serviceDurationMinutes = 60,
  onSelectSlot,
  selectedSlot,
}: SlotPickerProps) {
  // Generate next 14 IST calendar dates starting today
  const dates = React.useMemo(() => {
    const list: { fullDate: string; dayName: string; dayNum: number; monthName: string; isToday: boolean }[] = [];
    const todayIst = getIstDateString();
    const [baseY, baseM, baseD] = todayIst.split('-').map(Number);

    for (let i = 0; i < 14; i++) {
      const utcDate = new Date(Date.UTC(baseY, (baseM || 1) - 1, (baseD || 1) + i));
      const fullDate = utcDate.toISOString().slice(0, 10);

      list.push({
        fullDate,
        dayName: i === 0 ? 'Today' : i === 1 ? 'Tmrw' : DAY_NAMES[utcDate.getUTCDay()],
        dayNum: utcDate.getUTCDate(),
        monthName: MONTH_NAMES[utcDate.getUTCMonth()],
        isToday: i === 0,
      });
    }
    return list;
  }, []);

  const [selectedDate, setSelectedDate] = React.useState<string>(dates[0].fullDate);
  const [loading, setLoading] = React.useState<boolean>(false);
  const [slotsError, setSlotsError] = React.useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = React.useState<number>(0);
  const [dayAvailability, setDayAvailability] = React.useState<DayAvailability | null>(null);

  // Fetch live slots whenever selectedDate or selectedServiceId changes
  React.useEffect(() => {
    let isMounted = true;
    async function fetchSlots() {
      setLoading(true);
      setSlotsError(null);
      try {
        const queryParams = new URLSearchParams({
          date: selectedDate,
          ...(selectedServiceId ? { serviceId: selectedServiceId } : {}),
          durationMinutes: String(serviceDurationMinutes),
        });

        const res = await ApiClient.get<DayAvailability>(
          `/providers/${providerId}/availability?${queryParams.toString()}`
        );

        if (isMounted) {
          if (res.success && res.data) {
            setDayAvailability(res.data);
          } else {
            setDayAvailability(null);
            setSlotsError(
              res.error?.code === 'DATABASE_UNAVAILABLE'
                ? 'Schedule service is temporarily busy. Please try again in a moment.'
                : res.error?.message || 'Unable to load available time slots for this date.'
            );
          }
        }
      } catch {
        if (isMounted) {
          setDayAvailability(null);
          setSlotsError('Unable to load available time slots. Please check your connection and retry.');
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    fetchSlots();
    return () => {
      isMounted = false;
    };
  }, [providerId, selectedDate, selectedServiceId, serviceDurationMinutes, reloadNonce]);

  // Group slots into Morning, Afternoon, Evening
  const { morningSlots, afternoonSlots, eveningSlots } = React.useMemo(() => {
    if (!dayAvailability || !dayAvailability.slots) {
      return { morningSlots: [], afternoonSlots: [], eveningSlots: [] };
    }

    const morning: TimeSlot[] = [];
    const afternoon: TimeSlot[] = [];
    const evening: TimeSlot[] = [];

    dayAvailability.slots.forEach((slot) => {
      const hour = parseInt(slot.startTime.split(':')[0], 10);
      if (hour < 12) {
        morning.push(slot);
      } else if (hour < 17) {
        afternoon.push(slot);
      } else {
        evening.push(slot);
      }
    });

    return { morningSlots: morning, afternoonSlots: afternoon, eveningSlots: evening };
  }, [dayAvailability]);

  const availableCount = (dayAvailability?.slots || []).filter((s) => s.isAvailable).length;

  return (
    <div className="bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#1E2B40] rounded-2xl p-5 shadow-elevation-1">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-[#E6E8EB] dark:border-[#1E2B40] gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#17243A]/5 dark:bg-white/10 flex items-center justify-center text-[#17243A] dark:text-[#E9A23B]">
            <CalendarIcon className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-heading font-bold text-[#17243A] dark:text-[#F8F6F1] text-base">
              Select Date &amp; Time Slot
            </h3>
            <p className="text-xs text-[#64748B] dark:text-[#82978A]">
              Live schedule availability &bull; IST
            </p>
          </div>
        </div>

        {dayAvailability && !slotsError && (
          <Badge variant={dayAvailability.isOpen && availableCount > 0 ? 'success' : 'default'} size="sm">
            {dayAvailability.isOpen
              ? `${availableCount} slot${availableCount === 1 ? '' : 's'} available`
              : 'Closed / Day Off'}
          </Badge>
        )}
      </div>

      {/* Date Carousel Strip */}
      <div className="mt-4">
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-[#E6E8EB] dark:scrollbar-thumb-[#1E2B40]">
          {dates.map((d) => {
            const isSelected = selectedDate === d.fullDate;
            return (
              <button
                key={d.fullDate}
                type="button"
                onClick={() => setSelectedDate(d.fullDate)}
                className={`relative flex-shrink-0 flex flex-col items-center justify-center w-14 py-2.5 rounded-xl border text-center transition-all min-h-[54px] touch-manipulation active:scale-[0.97] ${
                  isSelected
                    ? 'border-[#17243A] dark:border-[#E9A23B] bg-[#17243A] dark:bg-[#E9A23B] text-[#F8F6F1] dark:text-[#17243A] shadow-sm'
                    : 'border-[#E6E8EB] dark:border-[#1E2B40] bg-[#F8F6F1] dark:bg-[#0E1624] hover:border-[#17243A]/40 dark:hover:border-[#E9A23B]/60 text-[#17243A] dark:text-[#F8F6F1]'
                }`}
              >
                <span className={`text-[10px] font-bold uppercase tracking-wider ${isSelected ? 'text-[#F8F6F1]/80 dark:text-[#17243A]/80' : 'text-[#64748B] dark:text-[#82978A]'}`}>
                  {d.dayName}
                </span>
                <span className="text-base font-extrabold leading-tight my-0.5 tabular-nums">
                  {d.dayNum}
                </span>
                <span className={`text-[9px] font-semibold ${isSelected ? 'text-[#E9A23B] dark:text-[#17243A]' : 'text-[#64748B] dark:text-[#82978A]'}`}>
                  {d.monthName}
                </span>
                {d.isToday && !isSelected && (
                  <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#E9A23B]" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Slots Section */}
      <div className="mt-6">
        {loading ? (
          <div className="space-y-4">
            <Skeleton className="h-6 w-32 rounded-md" />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {Array.from({ length: 8 }).map((_, i) => (
                <Skeleton key={i} className="h-11 rounded-xl" />
              ))}
            </div>
          </div>
        ) : slotsError ? (
          <div className="py-8 text-center flex flex-col items-center justify-center">
            <div className="w-12 h-12 rounded-full bg-[#C94C4C]/10 text-[#C94C4C] flex items-center justify-center mb-3">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h4 className="font-heading font-semibold text-[#17243A] dark:text-[#F8F6F1] text-sm">
              Could Not Load Schedule
            </h4>
            <p className="text-xs text-[#64748B] dark:text-[#82978A] mt-1 max-w-sm">
              {slotsError}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={() => setReloadNonce((n) => n + 1)}
            >
              Retry
            </Button>
          </div>
        ) : !dayAvailability?.isOpen ? (
          <div className="py-8 text-center flex flex-col items-center justify-center">
            <div className="w-12 h-12 rounded-full bg-[#F8F6F1] dark:bg-[#0E1624] border border-[#E6E8EB] dark:border-[#1E2B40] flex items-center justify-center text-[#64748B] dark:text-[#82978A] mb-3">
              <Clock className="w-6 h-6" />
            </div>
            <h4 className="font-heading font-semibold text-[#17243A] dark:text-[#F8F6F1] text-sm">
              Provider Unavailable on this Date
            </h4>
            <p className="text-xs text-[#64748B] dark:text-[#82978A] mt-1 max-w-sm">
              {dayAvailability?.reason || 'The provider is not taking appointments on this day. Please pick another date.'}
            </p>
          </div>
        ) : availableCount === 0 ? (
          <div className="py-8 text-center flex flex-col items-center justify-center">
            <div className="w-12 h-12 rounded-full bg-[#E9A23B]/15 text-[#9A5E08] dark:text-[#E9A23B] flex items-center justify-center mb-3">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h4 className="font-heading font-semibold text-[#17243A] dark:text-[#F8F6F1] text-sm">
              All Slots Fully Booked
            </h4>
            <p className="text-xs text-[#64748B] dark:text-[#82978A] mt-1">
              Every appointment slot has been reserved for this date. Check tomorrow or upcoming days.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Morning */}
            {morningSlots.length > 0 && (
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#64748B] dark:text-[#82978A] mb-2.5">
                  <Sun className="w-3.5 h-3.5 text-[#E9A23B]" />
                  <span>Morning Slots (09:00 AM - 12:00 PM)</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                  {morningSlots.map((slot) => (
                    <SlotButton
                      key={slot.startTime}
                      slot={slot}
                      isSelected={selectedSlot?.startTime === slot.startTime}
                      onSelect={() => onSelectSlot(slot, selectedDate)}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Afternoon */}
            {afternoonSlots.length > 0 && (
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#64748B] dark:text-[#82978A] mb-2.5">
                  <Sunset className="w-3.5 h-3.5 text-[#E9A23B]" />
                  <span>Afternoon Slots (12:00 PM - 05:00 PM)</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                  {afternoonSlots.map((slot) => (
                    <SlotButton
                      key={slot.startTime}
                      slot={slot}
                      isSelected={selectedSlot?.startTime === slot.startTime}
                      onSelect={() => onSelectSlot(slot, selectedDate)}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Evening */}
            {eveningSlots.length > 0 && (
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#64748B] dark:text-[#82978A] mb-2.5">
                  <Moon className="w-3.5 h-3.5 text-[#233B5D] dark:text-[#82978A]" />
                  <span>Evening Slots (05:00 PM - 08:00 PM)</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                  {eveningSlots.map((slot) => (
                    <SlotButton
                      key={slot.startTime}
                      slot={slot}
                      isSelected={selectedSlot?.startTime === slot.startTime}
                      onSelect={() => onSelectSlot(slot, selectedDate)}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Selected Slot Feedback Banner */}
      <AnimatePresence>
        {selectedSlot && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="mt-5 p-3.5 rounded-xl bg-[#F8F6F1] dark:bg-[#0E1624] border border-[#17243A]/20 dark:border-[#E9A23B]/40 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-[#17243A] dark:bg-[#E9A23B] text-[#F8F6F1] dark:text-[#17243A] flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#17243A] dark:text-[#F8F6F1] truncate tabular-nums">
                  Selected: {selectedDate} at {selectedSlot.startTime} – {selectedSlot.endTime}
                </div>
                <div className="text-[11px] text-[#64748B] dark:text-[#82978A]">
                  Your appointment time is reserved exclusively for you.
                </div>
              </div>
            </div>
            <Badge variant="brand" size="sm" className="shrink-0">
              Confirmed Slot
            </Badge>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function SlotButton({
  slot,
  isSelected,
  onSelect,
}: {
  slot: TimeSlot;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const [shaking, setShaking] = React.useState(false);

  if (!slot.isAvailable) {
    return (
      <motion.button
        type="button"
        animate={shaking ? { x: [-6, 6, -5, 5, -2, 2, 0] } : { x: 0 }}
        transition={{ duration: 0.35 }}
        onClick={() => {
          setShaking(true);
          setTimeout(() => setShaking(false), 400);
        }}
        className="px-3 py-2 rounded-xl border border-[#C94C4C]/30 bg-[#C94C4C]/5 text-[#64748B] dark:text-[#82978A] flex flex-col items-center justify-center cursor-pointer text-xs group relative transition-colors min-h-[46px] touch-manipulation"
        title="Slot already reserved by another booking"
      >
        <span className="font-semibold line-through text-[#C94C4C] tabular-nums">{slot.startTime}</span>
        <span className="text-[10px] text-[#C94C4C] font-medium">
          {shaking ? 'Unavailable' : 'Booked'}
        </span>
      </motion.button>
    );
  }

  return (
    <motion.button
      type="button"
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 400, damping: 20 }}
      onClick={onSelect}
      className={`px-3 py-2 rounded-xl border text-xs font-semibold flex flex-col items-center justify-center transition-all min-h-[46px] touch-manipulation ${
        isSelected
          ? 'border-[#17243A] dark:border-[#E9A23B] bg-[#17243A] dark:bg-[#E9A23B] text-[#F8F6F1] dark:text-[#17243A] shadow-sm ring-2 ring-[#E9A23B]/40'
          : 'border-[#E6E8EB] dark:border-[#1E2B40] bg-white dark:bg-[#0E1624] hover:border-[#17243A] dark:hover:border-[#E9A23B] text-[#17243A] dark:text-[#F8F6F1]'
      }`}
    >
      <span className="font-bold tabular-nums">{slot.startTime}</span>
      <span className={`text-[10px] tabular-nums ${isSelected ? 'text-[#F8F6F1]/80 dark:text-[#17243A]/80' : 'text-[#64748B] dark:text-[#82978A]'}`}>
        to {slot.endTime}
      </span>
    </motion.button>
  );
}
