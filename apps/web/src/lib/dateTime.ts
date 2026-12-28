export const IST_TIME_ZONE = 'Asia/Kolkata';

/**
 * Returns the calendar date ("YYYY-MM-DD") in Asia/Kolkata without UTC day-shift bugs.
 */
export function getIstDateString(input?: string | Date): string {
  const d = input ? new Date(input) : new Date();
  if (Number.isNaN(d.getTime())) {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: IST_TIME_ZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  }
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

/**
 * Converts an IST calendar date ("YYYY-MM-DD") and 24-hour time ("HH:MM")
 * into a UTC ISO 8601 timestamp string ending in "Z".
 */
export function toUtcIsoFromIst(dateStr: string, timeStr: string): string {
  const isoWithOffset = `${dateStr}T${timeStr}:00+05:30`;
  const parsed = new Date(isoWithOffset);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error('Invalid date or time slot selected.');
  }
  return parsed.toISOString();
}

/**
 * Adds a duration in minutes to a UTC ISO timestamp, safely crossing midnight/month boundaries.
 */
export function addMinutesToUtcIso(startUtcIso: string, durationMinutes: number): string {
  const startMs = new Date(startUtcIso).getTime();
  if (Number.isNaN(startMs)) {
    throw new Error('Invalid start timestamp.');
  }
  return new Date(startMs + durationMinutes * 60 * 1000).toISOString();
}

/**
 * Formats a UTC ISO timestamp as a full Indian date in Asia/Kolkata.
 */
export function formatIstDate(iso: string | Date): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString('en-IN', {
    timeZone: IST_TIME_ZONE,
    weekday: 'long',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Formats a UTC start/end timestamp pair as an IST time range (e.g., "11:00 AM – 11:30 AM IST").
 */
export function formatIstTimeRange(startIso: string | Date, endIso: string | Date): string {
  const start = new Date(startIso);
  const end = new Date(endIso);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return '';
  }

  const fmt = (d: Date) =>
    d
      .toLocaleTimeString('en-IN', {
        timeZone: IST_TIME_ZONE,
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      })
      .toUpperCase();

  return `${fmt(start)} – ${fmt(end)} IST`;
}

/**
 * Formats a UTC ISO timestamp as a compact Indian date & time in Asia/Kolkata.
 */
export function formatIstDateTime(iso: string | Date): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString('en-IN', {
    timeZone: IST_TIME_ZONE,
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}
