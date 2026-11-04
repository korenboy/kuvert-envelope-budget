// Owned by agent A. Engine-derived views. Balance math only through src/lib/budget.
import { useMemo } from 'react';

import { computeMonth, type BudgetData, type MonthSummary } from '@/lib/budget';
import type { YearMonth } from '@/lib/data';
import { useData } from '@/lib/data/DataProvider';

import { useAsyncData, type AsyncState } from './use-async-data';

/** All budget data (envelopes incl. archived, transactions, assignments). */
export function useBudgetData(): AsyncState<BudgetData> {
  const { budget } = useData();
  return useAsyncData(() => budget.load(), ['envelopes', 'transactions', 'assignments'], [budget]);
}

/** Month summary: RTA, per-envelope assigned/spent/available/fill (SPEC §3). */
export function useBudgetMonth(month: YearMonth): AsyncState<MonthSummary> & { budget: BudgetData | undefined } {
  const state = useBudgetData();
  const summary = useMemo(() => (state.data ? computeMonth(state.data, month) : undefined), [state.data, month]);
  return { ...state, data: summary, budget: state.data };
}

/** Ready to Assign as of a month, or undefined while loading. */
export function useReadyToAssign(month: YearMonth): number | undefined {
  return useBudgetMonth(month).data?.readyToAssignMinor;
}
