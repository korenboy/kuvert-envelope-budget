// The injected clock: the only source of "now", "today" and the current month.
import type { Clock } from '../data/repositories.ts';
import type { LocalDate, YearMonth } from '../data/types.ts';
import { addDays, compareDates, localDateOf, localMonthOf, localNoonMs, monthOf } from './dates.ts';

/** Device clock in the device time zone. */
export function systemClock(): Clock {
  return {
    now: () => Date.now(),
    today: () => localDateOf(new Date()),
    currentMonth: () => localMonthOf(new Date()),
  };
}

export type ManualClock = Clock & {
  setToday(date: LocalDate): void;
  advanceDays(days: number): void;
};

/**
 * Deterministic clock for tests and demos. `today` is fixed until changed; `now()` starts at
 * local noon of that day and increases by 1 ms per call, so timestamps are strictly ordered.
 */
export function manualClock(today: LocalDate): ManualClock {
  let date = today;
  let ms = localNoonMs(today);
  return {
    now: () => {
      ms += 1;
      return ms;
    },
    today: () => date,
    currentMonth: () => monthOf(date),
    setToday(next) {
      date = next;
      ms = Math.max(ms, localNoonMs(next));
    },
    advanceDays(days) {
      this.setToday(addDays(date, days));
    },
  };
}

export function todayFrom(clock: Clock): LocalDate {
  return clock.today();
}

export function currentMonthFrom(clock: Clock): YearMonth {
  return clock.currentMonth();
}

export function isToday(date: LocalDate, clock: Clock): boolean {
  return date === clock.today();
}

/** A date after today (e.g. a scheduled transaction). */
export function isFutureDate(date: LocalDate, clock: Clock): boolean {
  return compareDates(date, clock.today()) > 0;
}
