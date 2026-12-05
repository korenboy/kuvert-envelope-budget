// Owned by agent B. Month navigation for Envelopes home and Envelope detail: label, prev/next,
// back to the current month. Logs feature_used {history_over_2_months} when a month more than
// 2 months back is opened by going back (v1.0 has no history limit; this only measures use,
// ANALYTICS §3). Going forward or back to the current month cannot open an older month.
import { useCallback } from 'react';

import { isHistoryOverThreshold, track } from '@/lib/analytics';
import type { YearMonth } from '@/lib/data';
import { deviceLocaleTag } from '@/lib/i18n';
import { formatMonthLabel } from '@/lib/time';

import { useMonthNavigator } from './use-month';

export type MonthNav = {
  month: YearMonth;
  currentMonth: YearMonth;
  /** month − current (negative = past). */
  offset: number;
  label: string;
  isCurrent: boolean;
  goPrev: () => void;
  goNext: () => void;
  goToCurrent: () => void;
};

export function useMonthNav(initial?: YearMonth): MonthNav {
  const nav = useMonthNavigator(initial);

  const goPrev = useCallback(() => {
    const target = nav.offset - 1;
    nav.goPrev();
    if (isHistoryOverThreshold(target)) track({ name: 'feature_used', params: { feature: 'history_over_2_months' } });
  }, [nav]);

  const goNext = useCallback(() => {
    nav.goNext();
  }, [nav]);

  return {
    month: nav.month,
    currentMonth: nav.currentMonth,
    offset: nav.offset,
    label: formatMonthLabel(nav.month, deviceLocaleTag()),
    isCurrent: nav.offset === 0,
    goPrev,
    goNext,
    goToCurrent: () => nav.goTo(nav.currentMonth),
  };
}
