// Owned by agent A. Month navigation state for Envelopes home and Envelope detail.
import { useCallback, useEffect, useRef, useState } from 'react';

import type { YearMonth } from '@/lib/data';
import { addMonths, monthsBetween } from '@/lib/time';

import { useCurrentMonth } from './use-clock';

export type MonthNavigator = {
  month: YearMonth;
  currentMonth: YearMonth;
  /** month − current (negative = past). */
  offset: number;
  goPrev: () => void;
  goNext: () => void;
  goTo: (month: YearMonth) => void;
};

export function useMonthNavigator(initial?: YearMonth): MonthNavigator {
  const currentMonth = useCurrentMonth();
  const [month, setMonth] = useState<YearMonth>(initial ?? currentMonth);

  // When the calendar month changes while the user is looking at the (old) current month,
  // follow it to the new current month.
  const previousCurrent = useRef(currentMonth);
  useEffect(() => {
    const before = previousCurrent.current;
    previousCurrent.current = currentMonth;
    if (before !== currentMonth) setMonth((m) => (m === before ? currentMonth : m));
  }, [currentMonth]);

  const goPrev = useCallback(() => setMonth((m) => addMonths(m, -1)), []);
  const goNext = useCallback(() => setMonth((m) => addMonths(m, 1)), []);
  return {
    month,
    currentMonth,
    offset: monthsBetween(currentMonth, month),
    goPrev,
    goNext,
    goTo: setMonth,
  };
}
