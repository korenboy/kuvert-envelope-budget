// Local dates and months (device time zone). STUB from P0.5 — agent A ports CoupleLess
// src/lib/time (without the hard-coded Asia/Jerusalem) and adds tests. Same signatures.
import type { LocalDate, YearMonth } from '../data/types.ts';

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** Local wall date of an instant in the device time zone. Never toISOString(). */
export function localDateOf(instant: Date): LocalDate {
  return `${instant.getFullYear()}-${pad(instant.getMonth() + 1)}-${pad(instant.getDate())}`;
}
export function monthOf(date: LocalDate): YearMonth {
  return date.slice(0, 7);
}
/** Shift a month by n (negative = back). */
export function addMonths(month: YearMonth, n: number): YearMonth {
  const [y, m] = month.split('-').map(Number);
  const idx = y * 12 + (m - 1) + n;
  return `${Math.floor(idx / 12)}-${pad((idx % 12) + 1)}`;
}
/** Whole months from `from` to `to` (to − from). */
export function monthsBetween(from: YearMonth, to: YearMonth): number {
  const [fy, fm] = from.split('-').map(Number);
  const [ty, tm] = to.split('-').map(Number);
  return (ty - fy) * 12 + (tm - fm);
}
export function compareMonths(a: YearMonth, b: YearMonth): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
export function daysInMonth(month: YearMonth): number {
  const [y, m] = month.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}
export function lastDayOfMonth(month: YearMonth): LocalDate {
  return `${month}-${pad(daysInMonth(month))}`;
}
export function isValidLocalDate(value: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const mo = Number(m[2]);
  const d = Number(m[3]);
  return mo >= 1 && mo <= 12 && d >= 1 && d <= daysInMonth(`${m[1]}-${m[2]}`);
}
export function isValidYearMonth(value: string): boolean {
  const m = /^(\d{4})-(\d{2})$/.exec(value);
  return m !== null && Number(m[2]) >= 1 && Number(m[2]) <= 12;
}
/** LocalDate → Date at local noon (safe for display formatting). */
export function dateFromLocal(date: LocalDate): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}
/** "November 2026" in the given locale. */
export function formatMonthLabel(month: YearMonth, locale?: string): string {
  const [y, m] = month.split('-').map(Number);
  return new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(new Date(y, m - 1, 1, 12));
}
/** "Nov 4" (or "Nov 4, 2025" outside the current year) in the given locale. */
export function formatDateLabel(date: LocalDate, locale?: string, currentYear?: number): string {
  const d = dateFromLocal(date);
  const sameYear = currentYear === undefined || d.getFullYear() === currentYear;
  return new Intl.DateTimeFormat(locale, sameYear ? { month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' }).format(d);
}
