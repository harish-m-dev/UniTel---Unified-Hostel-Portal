import type { DayMessMenu } from '../types/unitel';

export const DAYS_OF_WEEK: { day: DayMessMenu['day']; fullName: string }[] = [
  { day: 'Mon', fullName: 'Monday' },
  { day: 'Tue', fullName: 'Tuesday' },
  { day: 'Wed', fullName: 'Wednesday' },
  { day: 'Thu', fullName: 'Thursday' },
  { day: 'Fri', fullName: 'Friday' },
  { day: 'Sat', fullName: 'Saturday' },
  { day: 'Sun', fullName: 'Sunday' },
];

/** Format a date offset relative to today as ISO YYYY-MM-DD (local timezone). */
export function isoFromToday(offsetDays: number): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Format an ISO YYYY-MM-DD string as short readable date (e.g. "24 Dec"). */
export function formatShortDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

/** Format a date range compactly (e.g. "25 Dec–27 Dec"). */
export function formatDateRange(fromIso: string, toIso: string): string {
  if (fromIso === toIso) return formatShortDate(fromIso);
  return `${formatShortDate(fromIso)}–${formatShortDate(toIso)}`;
}

/** Get the 3-letter weekday key matching today's local date. */
export function getTodayDayKey(): DayMessMenu['day'] {
  const keys: DayMessMenu['day'][] = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return keys[new Date().getDay()];
}

/** Derive a clean default roll / college ID from an institutional email address. */
export function deriveCollegeIdFromEmail(email: string | null | undefined): string {
  if (!email) return '';
  const local = email.split('@')[0] ?? '';
  return local.replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase().slice(0, 20);
}

/** Convert an email address into a safe deterministic Firestore document ID. */
export function emailToDocId(email: string): string {
  return email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 120);
}

