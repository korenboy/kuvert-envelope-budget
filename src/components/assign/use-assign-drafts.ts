// Draft amounts of the Assign editor (sheet and onboarding). The live preview (RTA and
// available per envelope) is the engine's computeMonth over the budget data plus the drafts as
// assignments, so all balance math stays in src/lib/budget.
import { useCallback, useMemo, useState } from 'react';

import { useMoney } from '@/hooks/use-format-money';
import { track } from '@/lib/analytics';
import { computeMonth, planFillAllToTarget, planFillEvenly, planFillToTarget, type Allocation, type FillPlan, type MonthSummary } from '@/lib/budget';
import type { Assignment, BudgetData, Id, YearMonth } from '@/lib/data';
import type { MoneyParseError } from '@/lib/money';

export type AssignNotice = 'no_money' | 'already_funded' | 'partial' | null;

export type AssignDrafts = {
  drafts: Record<Id, string>;
  setDraft: (id: Id, text: string) => void;
  /** Engine summary of the month without the drafts. */
  base: MonthSummary;
  /** Engine summary with the drafts applied (live RTA / available). */
  preview: MonthSummary;
  /** Valid non-zero drafts. */
  allocations: Allocation[];
  /** Drafts that do not parse (by envelope id). */
  invalid: Record<Id, MoneyParseError>;
  totalMinor: number;
  notice: AssignNotice;
  clearNotice: () => void;
  fillOne: (id: Id) => void;
  fillAll: () => void;
  fillEvenly: (ids: readonly Id[]) => void;
  usedFillToTarget: boolean;
  usedFillAll: boolean;
  usedFillEvenly: boolean;
};

const EMPTY: BudgetData = { envelopes: [], transactions: [], assignments: [] };

export function useAssignDrafts(data: BudgetData | undefined, month: YearMonth): AssignDrafts {
  const money = useMoney();
  const [drafts, setDrafts] = useState<Record<Id, string>>({});
  const [notice, setNotice] = useState<AssignNotice>(null);
  const [usedFillToTarget, setUsedFillToTarget] = useState(false);
  const [usedFillAll, setUsedFillAll] = useState(false);
  const [usedFillEvenly, setUsedFillEvenly] = useState(false);
  const source = data ?? EMPTY;

  const { allocations, invalid } = useMemo(() => {
    const out: Allocation[] = [];
    const bad: Record<Id, MoneyParseError> = {};
    for (const [envelopeId, text] of Object.entries(drafts)) {
      if (text.trim() === '') continue;
      const parsed = money.parse(text);
      if (parsed.ok) out.push({ envelopeId, amountMinor: parsed.minor });
      else bad[envelopeId] = parsed.error;
    }
    return { allocations: out, invalid: bad };
  }, [drafts, money]);

  const base = useMemo(() => computeMonth(source, month), [source, month]);
  const preview = useMemo(() => {
    if (allocations.length === 0) return base;
    const extra: Assignment[] = allocations.map((a) => ({
      id: `draft-${a.envelopeId}`,
      envelopeId: a.envelopeId,
      month,
      amountMinor: a.amountMinor,
      transferGroup: null,
      createdAt: 0,
    }));
    return computeMonth({ ...source, assignments: [...source.assignments, ...extra] }, month);
  }, [allocations, base, source, month]);

  const setDraft = useCallback((id: Id, text: string) => {
    setNotice(null);
    setDrafts((d) => ({ ...d, [id]: text }));
  }, []);

  /** Adds a plan's allocations to the current drafts. */
  const apply = useCallback(
    (plan: FillPlan) => {
      setDrafts((d) => {
        const next = { ...d };
        for (const a of plan.allocations) {
          const current = money.parse(next[a.envelopeId] ?? '');
          next[a.envelopeId] = money.toInput((current.ok ? current.minor : 0) + a.amountMinor);
        }
        return next;
      });
    },
    [money],
  );

  const runFill = useCallback(
    (scope: 'one' | 'all', plan: () => FillPlan) => {
      if (preview.readyToAssignMinor <= 0) {
        setNotice('no_money');
        track({ name: 'fill_to_target_tap', params: { scope, result: 'no_money' } });
        return;
      }
      const p = plan();
      if (p.result === 'nothing_to_fill') {
        setNotice('already_funded');
        track({ name: 'fill_to_target_tap', params: { scope, result: 'nothing_to_fill' } });
        return;
      }
      apply(p);
      setNotice(p.result === 'partial' ? 'partial' : p.result === 'no_money' ? 'no_money' : null);
      track({ name: 'fill_to_target_tap', params: { scope, result: p.result } });
      if (scope === 'one') setUsedFillToTarget(true);
      else setUsedFillAll(true);
    },
    [apply, preview.readyToAssignMinor],
  );

  const fillOne = useCallback((id: Id) => runFill('one', () => planFillToTarget(preview, id)), [runFill, preview]);
  const fillAll = useCallback(() => runFill('all', () => planFillAllToTarget(preview)), [runFill, preview]);
  const fillEvenly = useCallback(
    (ids: readonly Id[]) => {
      if (preview.readyToAssignMinor <= 0) {
        setNotice('no_money');
        return;
      }
      apply(planFillEvenly(preview.readyToAssignMinor, ids));
      setNotice(null);
      setUsedFillEvenly(true);
    },
    [apply, preview.readyToAssignMinor],
  );

  return {
    drafts,
    setDraft,
    base,
    preview,
    allocations,
    invalid,
    totalMinor: allocations.reduce((sum, a) => sum + a.amountMinor, 0),
    notice,
    clearNotice: () => setNotice(null),
    fillOne,
    fillAll,
    fillEvenly,
    usedFillToTarget,
    usedFillAll,
    usedFillEvenly,
  };
}
