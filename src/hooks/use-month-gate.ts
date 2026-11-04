// Owned by agent B. Month navigation with the free-plan history gate (SPEC §5): going further
// back than FREE_HISTORY_MONTHS_BACK calls requirePro('full_history'); month_navigate is
// logged only when the navigation happens.
import { useCallback } from 'react';

import { track } from '@/lib/analytics';
import type { YearMonth } from '@/lib/data';
import { canViewMonth } from '@/lib/entitlements';
import { deviceLocaleTag } from '@/lib/i18n';
import { requirePro } from '@/lib/navigation/paywall';
import { formatMonthLabel } from '@/lib/time';

import { useEntitlements } from './use-entitlements';
import { useMonthNavigator } from './use-month';

export type MonthGate = {
  month: YearMonth;
  currentMonth: YearMonth;
  /** month − current (negative = past). */
  offset: number;
  label: string;
  isCurrent: boolean;
  /** False when the previous month needs Pro (the button still opens the paywall). */
  prevUnlocked: boolean;
  goPrev: () => void;
  goNext: () => void;
  goToCurrent: () => void;
};

export function useMonthGate(initial?: YearMonth): MonthGate {
  const nav = useMonthNavigator(initial);
  const { isPro } = useEntitlements();
  const prevUnlocked = canViewMonth({ isPro }, -(nav.offset - 1));

  const goPrev = useCallback(() => {
    if (!prevUnlocked) {
      requirePro('full_history');
      return;
    }
    nav.goPrev();
    track({ name: 'month_navigate', params: { direction: 'prev', months_from_current: nav.offset - 1 } });
  }, [nav, prevUnlocked]);

  const goNext = useCallback(() => {
    nav.goNext();
    track({ name: 'month_navigate', params: { direction: 'next', months_from_current: nav.offset + 1 } });
  }, [nav]);

  return {
    month: nav.month,
    currentMonth: nav.currentMonth,
    offset: nav.offset,
    label: formatMonthLabel(nav.month, deviceLocaleTag()),
    isCurrent: nav.offset === 0,
    prevUnlocked,
    goPrev,
    goNext,
    goToCurrent: () => nav.goTo(nav.currentMonth),
  };
}
