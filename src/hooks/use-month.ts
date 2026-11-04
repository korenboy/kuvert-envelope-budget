// Owned by agent A. Month navigation state for Envelopes home and Envelope detail.
// Gating (free plan: max 2 months back) is the screen's job via canViewMonth/requirePro.
import { useCallback, useState } from 'react';

import type { YearMonth } from '@/lib/data';
import { addMonths, monthsBetween } from '@/lib/time';

import { useCurrentMonth } from './use-clock';

export type MonthNavigator = {
  month: YearMonth;
  currentMonth: YearMonth;
  /** month − current (negative = past). */
  offset: number;
  /** The month one step away in a direction (for gating before moving). */
  peek: (direction: 'prev' | 'next') => YearMonth;
  goPrev: () => void;
  goNext: () => void;
  goTo: (month: YearMonth) => void;
};

export function useMonthNavigator(initial?: YearMonth): MonthNavigator {
  const currentMonth = useCurrentMonth();
  const [month, setMonth] = useState<YearMonth>(initial ?? currentMonth);
  const peek = useCallback((d: 'prev' | 'next') => addMonths(month, d === 'prev' ? -1 : 1), [month]);
  return {
    month,
    currentMonth,
    offset: monthsBetween(currentMonth, month),
    peek,
    goPrev: () => setMonth((m) => addMonths(m, -1)),
    goNext: () => setMonth((m) => addMonths(m, 1)),
    goTo: setMonth,
  };
}
