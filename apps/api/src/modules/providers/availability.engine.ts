import { DayOfWeek } from '@bookwise/shared';
import { TimeSlot, DayAvailability } from '@bookwise/shared';

export interface RawRule {
  dayOfWeek: string;
  startTime: string; // "HH:MM"
  endTime: string;   // "HH:MM"
  slotDurationMinutes: number;
  isActive: boolean;
}

export interface RawException {
  date: string;       // "YYYY-MM-DD"
  isAvailable: boolean;
  startTime?: string | null;
  endTime?: string | null;
  reason?: string | null;
}

export interface RawBooking {
  startTs: Date;
  endTs: Date;
  status: string;
  heldUntil?: Date | null;
}

export interface ComputeSlotsOptions {
  date: string; // "YYYY-MM-DD"
  durationMinutes?: number;
  rules: RawRule[];
  exceptions: RawException[];
  bookings: RawBooking[];
  currentTime?: Date;
  timezoneOffsetMinutes?: number; // default +330 for IST (+05:30)
}

const DAY_NAMES: DayOfWeek[] = [
  DayOfWeek.SUNDAY,
  DayOfWeek.MONDAY,
  DayOfWeek.TUESDAY,
  DayOfWeek.WEDNESDAY,
  DayOfWeek.THURSDAY,
  DayOfWeek.FRIDAY,
  DayOfWeek.SATURDAY,
];

/**
 * Parses "HH:MM" string into minutes from 00:00.
 */
export function timeToMinutes(timeStr: string): number {
  const [hours, minutes] = timeStr.split(':').map((v) => parseInt(v, 10));
  return hours * 60 + minutes;
}

/**
 * Converts minutes from 00:00 into "HH:MM" (24h).
 */
export function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Converts date string "YYYY-MM-DD" and "HH:MM" into UTC Date object assuming IST (+05:30)
 */
export function createSlotDateTime(dateStr: string, timeStr: string, offsetMinutes = 330): Date {
  const [year, month, day] = dateStr.split('-').map((v) => parseInt(v, 10));
  const [hours, minutes] = timeStr.split(':').map((v) => parseInt(v, 10));

  // Date.UTC expects 0-indexed month
  const utcMillis = Date.UTC(year, month - 1, day, hours, minutes, 0, 0) - offsetMinutes * 60 * 1000;
  return new Date(utcMillis);
}

/**
 * Pure Availability Calculation Engine for Bookwise
 */
export function computeDayAvailability(options: ComputeSlotsOptions): DayAvailability {
  const {
    date,
    durationMinutes = 60,
    rules,
    exceptions,
    bookings,
    currentTime = new Date(),
    timezoneOffsetMinutes = 330, // Default to Indian Standard Time (IST)
  } = options;

  // 1. Determine day of week for given date
  const [year, month, day] = date.split('-').map((v) => parseInt(v, 10));
  // Create Date at midday UTC to accurately get the calendar day of week
  const dateObj = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  const dayIndex = dateObj.getUTCDay();
  const dayOfWeek = DAY_NAMES[dayIndex];

  // 2. Check for date-specific exceptions
  const exception = exceptions.find((e) => e.date === date);

  if (exception && !exception.isAvailable) {
    return {
      date,
      dayOfWeek,
      isOpen: false,
      slots: [],
      reason: exception.reason || 'Provider is unavailable on this date',
    };
  }

  // 3. Determine working hours: either from exception override or recurring weekly rule
  let startTimeStr = '09:00';
  let endTimeStr = '18:00';
  let slotDuration = durationMinutes;

  if (exception && exception.isAvailable && exception.startTime && exception.endTime) {
    startTimeStr = exception.startTime;
    endTimeStr = exception.endTime;
  } else {
    const activeRule = rules.find((r) => r.dayOfWeek === dayOfWeek && r.isActive);
    if (!activeRule) {
      return {
        date,
        dayOfWeek,
        isOpen: false,
        slots: [],
        reason: 'Provider does not work on this day of the week',
      };
    }
    startTimeStr = activeRule.startTime;
    endTimeStr = activeRule.endTime;
    slotDuration = durationMinutes || activeRule.slotDurationMinutes || 60;
  }

  const startMin = timeToMinutes(startTimeStr);
  const endMin = timeToMinutes(endTimeStr);

  if (startMin >= endMin) {
    return {
      date,
      dayOfWeek,
      isOpen: false,
      slots: [],
      reason: 'Invalid operating hours configuration',
    };
  }

  const slots: TimeSlot[] = [];
  const bufferMs = 15 * 60 * 1000; // 15-minute lead time buffer for on-demand bookings

  // 4. Generate discrete time intervals
  for (let current = startMin; current + slotDuration <= endMin; current += slotDuration) {
    const slotStartStr = minutesToTime(current);
    const slotEndStr = minutesToTime(current + slotDuration);

    const slotStartDateTime = createSlotDateTime(date, slotStartStr, timezoneOffsetMinutes);
    const slotEndDateTime = createSlotDateTime(date, slotEndStr, timezoneOffsetMinutes);

    // Format IST ISO string representation (+05:30)
    const startIso = `${date}T${slotStartStr}:00+05:30`;
    const endIso = `${date}T${slotEndStr}:00+05:30`;

    // Past time check
    if (slotStartDateTime.getTime() < currentTime.getTime() + bufferMs) {
      slots.push({
        startTime: slotStartStr,
        endTime: slotEndStr,
        startIso,
        endIso,
        isAvailable: false,
        reason: 'Slot is in the past',
      });
      continue;
    }

    // Booking & active hold conflict check
    let hasConflict = false;
    let conflictReason = '';

    for (const booking of bookings) {
      const bStart = new Date(booking.startTs).getTime();
      const bEnd = new Date(booking.endTs).getTime();
      const sStart = slotStartDateTime.getTime();
      const sEnd = slotEndDateTime.getTime();

      // Check slot hold expiration
      const isHoldActive =
        booking.status === 'pending' &&
        booking.heldUntil &&
        new Date(booking.heldUntil).getTime() > currentTime.getTime();

      const isConfirmed = ['confirmed', 'in_progress'].includes(booking.status);

      if ((isConfirmed || isHoldActive) && sStart < bEnd && sEnd > bStart) {
        hasConflict = true;
        conflictReason = isHoldActive ? 'Temporarily held by another user' : 'Already booked';
        break;
      }
    }

    if (hasConflict) {
      slots.push({
        startTime: slotStartStr,
        endTime: slotEndStr,
        startIso,
        endIso,
        isAvailable: false,
        reason: conflictReason,
      });
    } else {
      slots.push({
        startTime: slotStartStr,
        endTime: slotEndStr,
        startIso,
        endIso,
        isAvailable: true,
      });
    }
  }

  return {
    date,
    dayOfWeek,
    isOpen: slots.length > 0,
    slots,
  };
}

/**
 * Formats a Date into IST calendar date ("YYYY-MM-DD") and minutes from midnight in Asia/Kolkata.
 */
export function getIstDateAndMinutes(date: Date): { date: string; minutes: number; dayOfWeek: DayOfWeek } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const map: Record<string, string> = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }

  const dateStr = `${map.year}-${map.month}-${map.day}`;
  const hour = Number(map.hour) === 24 ? 0 : Number(map.hour);
  const minute = Number(map.minute);
  const [y, m, d] = dateStr.split('-').map((v) => parseInt(v, 10));
  const dayIndex = new Date(Date.UTC(y, m - 1, d, 12, 0, 0)).getUTCDay();

  return {
    date: dateStr,
    minutes: hour * 60 + minute,
    dayOfWeek: DAY_NAMES[dayIndex],
  };
}

/**
 * Validates that a requested [startTs, endTs] slot falls within the provider's configured
 * working hours / date exceptions in Asia/Kolkata using exact millisecond boundaries.
 */
export function validateSlotWithinProviderSchedule(params: {
  startTs: Date;
  endTs: Date;
  rules: RawRule[];
  exceptions: RawException[];
}): { valid: true } | { valid: false; reason: string } {
  const { startTs, endTs, rules, exceptions } = params;

  if (!Number.isFinite(startTs.getTime()) || !Number.isFinite(endTs.getTime())) {
    return { valid: false, reason: 'Invalid appointment start or end timestamp' };
  }
  if (startTs.getTime() >= endTs.getTime()) {
    return { valid: false, reason: 'Slot end time must be after start time' };
  }

  const startIst = getIstDateAndMinutes(startTs);
  const endIst = getIstDateAndMinutes(endTs);

  if (startIst.date !== endIst.date) {
    return { valid: false, reason: 'Appointment slots must start and end on the same IST calendar date' };
  }

  const startMs = startTs.getTime();
  const endMs = endTs.getTime();

  const exception = exceptions.find((e) => e.date === startIst.date);
  if (exception) {
    if (!exception.isAvailable) {
      return { valid: false, reason: exception.reason || 'Provider is unavailable on this date' };
    }
    if (exception.startTime && exception.endTime) {
      const openMs = createSlotDateTime(startIst.date, exception.startTime).getTime();
      const closeMs = createSlotDateTime(startIst.date, exception.endTime).getTime();
      if (openMs >= closeMs || startMs < openMs || endMs > closeMs) {
        return { valid: false, reason: 'Selected time slot is outside custom working hours for this date' };
      }
      return { valid: true };
    }
  }

  const activeRule = rules.find((r) => r.dayOfWeek === startIst.dayOfWeek && r.isActive);
  if (!activeRule) {
    return { valid: false, reason: 'Provider does not work on this day of the week' };
  }

  const ruleOpenMs = createSlotDateTime(startIst.date, activeRule.startTime).getTime();
  const ruleCloseMs = createSlotDateTime(startIst.date, activeRule.endTime).getTime();
  if (ruleOpenMs >= ruleCloseMs || startMs < ruleOpenMs || endMs > ruleCloseMs) {
    return { valid: false, reason: 'Selected time slot falls outside provider working hours' };
  }

  return { valid: true };
}
