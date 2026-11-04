// Fill plans (SPEC §3 rule 8). Pure: they only propose allocations; the UI confirms and the
// repository writes them as assignments.
import type { Id, MinorUnits } from '../data/types.ts';
import type { Allocation, FillPlan, MonthSummary } from './types.ts';

function plan(allocations: Allocation[], result: FillPlan['result']): FillPlan {
  return { allocations, totalMinor: allocations.reduce((sum, a) => sum + a.amountMinor, 0), result };
}

/** min(toTarget, RTA) for one envelope; 'nothing_to_fill' when no gap, 'no_money' when RTA ≤ 0. */
export function planFillToTarget(summary: MonthSummary, envelopeId: Id): FillPlan {
  const row = summary.envelopes.find((e) => e.envelope.id === envelopeId);
  const gap = row?.toTargetMinor ?? 0;
  if (gap <= 0) return plan([], 'nothing_to_fill');
  const rta = summary.readyToAssignMinor;
  if (rta <= 0) return plan([], 'no_money');
  const amount = Math.min(gap, rta);
  return plan([{ envelopeId, amountMinor: amount }], amount === gap ? 'filled' : 'partial');
}

/** Every active envelope in sort order until RTA runs out ('partial' if any gap stays unfunded). */
export function planFillAllToTarget(summary: MonthSummary): FillPlan {
  const gaps = summary.envelopes.filter((e) => e.toTargetMinor > 0);
  if (gaps.length === 0) return plan([], 'nothing_to_fill');
  let remaining = summary.readyToAssignMinor;
  if (remaining <= 0) return plan([], 'no_money');
  const allocations: Allocation[] = [];
  let unfunded = false;
  for (const row of gaps) {
    if (remaining <= 0) {
      unfunded = true;
      break;
    }
    const amount = Math.min(row.toTargetMinor, remaining);
    if (amount < row.toTargetMinor) unfunded = true;
    allocations.push({ envelopeId: row.envelope.id, amountMinor: amount });
    remaining -= amount;
  }
  return plan(allocations, unfunded ? 'partial' : 'filled');
}

/**
 * Splits RTA (if > 0) evenly in whole minor units; the remainder goes one unit each to the
 * first envelopes. Envelopes that would get 0 (RTA smaller than the count) are left out.
 */
export function planFillEvenly(rtaMinor: MinorUnits, envelopeIds: readonly Id[]): FillPlan {
  const ids = [...new Set(envelopeIds)];
  if (ids.length === 0) return plan([], 'nothing_to_fill');
  if (rtaMinor <= 0) return plan([], 'no_money');
  const base = Math.floor(rtaMinor / ids.length);
  const remainder = rtaMinor - base * ids.length;
  const allocations: Allocation[] = [];
  ids.forEach((envelopeId, i) => {
    const amount = base + (i < remainder ? 1 : 0);
    if (amount > 0) allocations.push({ envelopeId, amountMinor: amount });
  });
  return plan(allocations, 'filled');
}
