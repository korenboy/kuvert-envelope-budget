// Local wall dates ('YYYY-MM-DD') and months ('YYYY-MM') in the device time zone.
// Calendar math uses Date.UTC purely as a day counter, so no time zone or DST is involved;
// only localDateOf/localMonthOf read the device time zone (local getters of an instant).
import type { LocalDate, YearMonth } from '../data/types.ts';

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_PATTERN = /^(\d{4})-(\d{2})$/;
const DAY_MS = 24 * 60 * 60 * 1000;

function pad(value: number, length = 2): string {
  return String(value).padStart(length, '0');
}

export function makeDate(year: number, month: number, day: number): LocalDate {
  return `${pad(year, 4)}-${pad(month)}-${pad(day)}`;
}

export function makeMonth(year: number, month: number): YearMonth {
  return `${pad(year, 4)}-${pad(month)}`;
}

export function dateParts(date: LocalDate): { year: number; month: number; day: number } {
  const [year, month, day] = date.split('-').map(Number);
  return { year, month, day };
}

export function monthParts(month: YearMonth): { year: number; month: number } {
  const [year, m] = month.split('-').map(Number);
  return { year, month: m };
}

/** Local wall date of an instant in the device time zone. Never toISOString() (UTC bug). */
export function localDateOf(instant: Date): LocalDate {
  return makeDate(instant.getFullYear(), instant.getMonth() + 1, instant.getDate());
}

/** Local month of an instant in the device time zone. */
export function localMonthOf(instant: Date): YearMonth {
  return makeMonth(instant.getFullYear(), instant.getMonth() + 1);
}

export function monthOf(date: LocalDate): YearMonth {
  return date.slice(0, 7);
}

/** Shift a month by n (negative = back). Jan − 1 = Dec of the previous year. */
export function addMonths(month: YearMonth, n: number): YearMonth {
  const { year, month: m } = monthParts(month);
  const index = year * 12 + (m - 1) + n;
  const y = Math.floor(index / 12);
  return makeMonth(y, index - y * 12 + 1);
}

/** Whole months from `from` to `to` (to − from). */
export function monthsBetween(from: YearMonth, to: YearMonth): number {
  const a = monthParts(from);
  const b = monthParts(to);
  return (b.year - a.year) * 12 + (b.month - a.month);
}

export function compareMonths(a: YearMonth, b: YearMonth): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Fixed-width strings sort chronologically. */
export function compareDates(a: LocalDate, b: LocalDate): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function daysInMonth(month: YearMonth): number {
  const { year, month: m } = monthParts(month);
  return new Date(Date.UTC(year, m, 0)).getUTCDate();
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function firstDayOfMonth(month: YearMonth): LocalDate {
  return `${month}-01`;
}

export function lastDayOfMonth(month: YearMonth): LocalDate {
  return `${month}-${pad(daysInMonth(month))}`;
}

export function isValidLocalDate(value: unknown): value is LocalDate {
  if (typeof value !== 'string') return false;
  const m = DATE_PATTERN.exec(value);
  if (m === null) return false;
  const mo = Number(m[2]);
  const d = Number(m[3]);
  return mo >= 1 && mo <= 12 && d >= 1 && d <= daysInMonth(`${m[1]}-${m[2]}`);
}

export function isValidYearMonth(value: unknown): value is YearMonth {
  if (typeof value !== 'string') return false;
  const m = MONTH_PATTERN.exec(value);
  return m !== null && Number(m[2]) >= 1 && Number(m[2]) <= 12;
}

function dayNumber(date: LocalDate): number {
  const { year, month, day } = dateParts(date);
  return Date.UTC(year, month - 1, day) / DAY_MS;
}

function fromDayNumber(days: number): LocalDate {
  const value = new Date(days * DAY_MS);
  return makeDate(value.getUTCFullYear(), value.getUTCMonth() + 1, value.getUTCDate());
}

export function addDays(date: LocalDate, days: number): LocalDate {
  return fromDayNumber(dayNumber(date) + days);
}

/** Whole days from `from` to `to` (negative when `to` is earlier). DST-agnostic. */
export function daysBetween(from: LocalDate, to: LocalDate): number {
  return dayNumber(to) - dayNumber(from);
}

/** The same day `n` months later, clamped to the month's last day (Jan 31 + 1 = Feb 28/29). */
export function addMonthsToDate(date: LocalDate, n: number): LocalDate {
  const target = addMonths(monthOf(date), n);
  const day = Math.min(dateParts(date).day, daysInMonth(target));
  return `${target}-${pad(day)}`;
}

/** `count` months ending at `end` (inclusive), oldest first: monthRangeBack('2026-01', 3) = ['2025-11', '2025-12', '2026-01']. */
export function monthRangeBack(end: YearMonth, count: number): YearMonth[] {
  const result: YearMonth[] = [];
  for (let i = count - 1; i >= 0; i -= 1) result.push(addMonths(end, -i));
  return result;
}

/**
 * Default date for a new transaction while viewing `month`: today in the current month,
 * otherwise the last day of a past month or the first day of a future month.
 */
export function defaultDateForMonth(month: YearMonth, today: LocalDate): LocalDate {
  const current = monthOf(today);
  if (month === current) return today;
  return month < current ? lastDayOfMonth(month) : firstDayOfMonth(month);
}

/** LocalDate → Date at local noon (safe for display formatting on DST days). */
export function dateFromLocal(date: LocalDate): Date {
  const { year, month, day } = dateParts(date);
  return new Date(year, month - 1, day, 12);
}

/** Epoch ms of local noon on a date (device time zone). */
export function localNoonMs(date: LocalDate): number {
  return dateFromLocal(date).getTime();
}

/**
 * The locale tag for date formatting: always the Gregorian calendar, because budget months are Gregorian. Without it a device in
 * Saudi Arabia shows "Rajab 1448" and one in Thailand "December 2569", in any language. The tag extension is used and not the
 * `calendar` option, which Hermes on iOS ignores.
 */
export function gregorianLocale(locale?: string): string | undefined {
  if (locale === undefined) return undefined;
  const tag = locale.replace(/-ca(-[a-z0-9]{3,8})+/i, '').replace(/-u$/i, '');
  return /-u-/i.test(tag) ? tag.replace(/-u-/i, '-u-ca-gregory-') : `${tag}-u-ca-gregory`;
}

/** "November 2026" in the given locale. */
export function formatMonthLabel(month: YearMonth, locale?: string): string {
  const { year, month: m } = monthParts(month);
  return new Intl.DateTimeFormat(gregorianLocale(locale), { month: 'long', year: 'numeric' }).format(new Date(year, m - 1, 1, 12));
}

/** "Nov 4" (or "Nov 4, 2025" outside the current year) in the given locale. */
export function formatDateLabel(date: LocalDate, locale?: string, currentYear?: number): string {
  const d = dateFromLocal(date);
  const sameYear = currentYear === undefined || d.getFullYear() === currentYear;
  return new Intl.DateTimeFormat(
    gregorianLocale(locale),
    sameYear ? { month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' },
  ).format(d);
}
