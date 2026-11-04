// Balances derived from BudgetData (SPEC §3 rules 1–7). Single pass over the data per call:
// O(envelopes + transactions + assignments), no per-envelope scans.
import type { BudgetData, Envelope, Id, MinorUnits, YearMonth } from '../data/types.ts';
import type { EnvelopeMonth, MonthSummary } from './types.ts';

/** 'YYYY-MM-DD' → 'YYYY-MM' compared as fixed-width strings (no Date objects in the hot loop). */
function monthOfDate(date: string): string {
  return date.slice(0, 7);
}

/** Active envelopes first by sortOrder, then createdAt, then id (stable, deterministic). */
export function compareEnvelopes(a: Envelope, b: Envelope): number {
  return a.sortOrder - b.sortOrder || a.createdAt - b.createdAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

type Totals = {
  assignedBefore: MinorUnits;
  assignedThis: MinorUnits;
  spentBefore: MinorUnits;
  spentThis: MinorUnits;
};

function emptyTotals(): Totals {
  return { assignedBefore: 0, assignedThis: 0, spentBefore: 0, spentThis: 0 };
}

/** fill = available / max(target, assigned + rollover), clamped 0..1; 0 when the denominator ≤ 0 (rule 7). */
export function fillRatio(availableMinor: MinorUnits, targetMinor: MinorUnits | null, assignedMinor: MinorUnits, rolloverMinor: MinorUnits): number {
  const denominator = Math.max(targetMinor ?? 0, assignedMinor + rolloverMinor);
  if (denominator <= 0) return 0;
  const ratio = availableMinor / denominator;
  return ratio <= 0 ? 0 : ratio >= 1 ? 1 : ratio;
}

/** Rule 8: max(0, target − assigned this month); 0 without a target. */
export function toTarget(targetMinor: MinorUnits | null, assignedMinor: MinorUnits): MinorUnits {
  return targetMinor === null ? 0 : Math.max(0, targetMinor - assignedMinor);
}

/** Everything for month M: RTA (rule 6) and each active envelope's month view (rules 5, 7, 8). */
export function computeMonth(data: BudgetData, month: YearMonth): MonthSummary {
  const totals = new Map<Id, Totals>();
  const totalsFor = (id: Id): Totals => {
    let t = totals.get(id);
    if (t === undefined) {
      t = emptyTotals();
      totals.set(id, t);
    }
    return t;
  };

  let incomeUpTo = 0;
  let incomeThis = 0;
  let assignedUpTo = 0;
  let assignedThis = 0;
  let spentThis = 0;

  for (const a of data.assignments) {
    if (a.month > month) continue;
    const t = totalsFor(a.envelopeId);
    assignedUpTo += a.amountMinor;
    if (a.month === month) {
      t.assignedThis += a.amountMinor;
      assignedThis += a.amountMinor;
    } else {
      t.assignedBefore += a.amountMinor;
    }
  }

  for (const tx of data.transactions) {
    const m = monthOfDate(tx.date);
    if (m > month) continue;
    if (tx.kind === 'income') {
      incomeUpTo += tx.amountMinor;
      if (m === month) incomeThis += tx.amountMinor;
      continue;
    }
    if (m === month) spentThis += tx.amountMinor;
    if (tx.envelopeId === null) continue;
    const t = totalsFor(tx.envelopeId);
    if (m === month) t.spentThis += tx.amountMinor;
    else t.spentBefore += tx.amountMinor;
  }

  const active = data.envelopes.filter((e) => e.archivedAt === null).sort(compareEnvelopes);
  let overspentCount = 0;
  const envelopes: EnvelopeMonth[] = active.map((envelope) => {
    const t = totals.get(envelope.id) ?? emptyTotals();
    const rolloverMinor = t.assignedBefore - t.spentBefore;
    const availableMinor = rolloverMinor + t.assignedThis - t.spentThis;
    const overspent = availableMinor < 0;
    if (overspent) overspentCount += 1;
    return {
      envelope,
      assignedMinor: t.assignedThis,
      spentMinor: t.spentThis,
      rolloverMinor,
      availableMinor,
      targetMinor: envelope.targetMinor,
      fill: fillRatio(availableMinor, envelope.targetMinor, t.assignedThis, rolloverMinor),
      overspent,
      toTargetMinor: toTarget(envelope.targetMinor, t.assignedThis),
    };
  });

  return {
    month,
    readyToAssignMinor: incomeUpTo - assignedUpTo,
    incomeMinor: incomeThis,
    assignedMinor: assignedThis,
    spentMinor: spentThis,
    envelopes,
    overspentCount,
  };
}

/** Rule 5: assignments with month ≤ M − expenses dated in months ≤ M. */
export function envelopeAvailable(data: BudgetData, envelopeId: Id, month: YearMonth): MinorUnits {
  let total = 0;
  for (const a of data.assignments) {
    if (a.envelopeId === envelopeId && a.month <= month) total += a.amountMinor;
  }
  for (const tx of data.transactions) {
    if (tx.kind === 'expense' && tx.envelopeId === envelopeId && monthOfDate(tx.date) <= month) total -= tx.amountMinor;
  }
  return total;
}

/** All assignments − all expenses of an envelope, any month (incl. future ones). Used for archiving. */
export function envelopeAllTimeAvailable(data: BudgetData, envelopeId: Id): MinorUnits {
  let total = 0;
  for (const a of data.assignments) {
    if (a.envelopeId === envelopeId) total += a.amountMinor;
  }
  for (const tx of data.transactions) {
    if (tx.kind === 'expense' && tx.envelopeId === envelopeId) total -= tx.amountMinor;
  }
  return total;
}

/** Rule 6: income dated ≤ end of M − assignments with month ≤ M (all envelopes, archived too). */
export function readyToAssign(data: BudgetData, month: YearMonth): MinorUnits {
  let total = 0;
  for (const tx of data.transactions) {
    if (tx.kind === 'income' && monthOfDate(tx.date) <= month) total += tx.amountMinor;
  }
  for (const a of data.assignments) {
    if (a.month <= month) total -= a.amountMinor;
  }
  return total;
}

/** The month view of one envelope in a summary (undefined when archived or unknown). */
export function findEnvelopeMonth(summary: MonthSummary, envelopeId: Id): EnvelopeMonth | undefined {
  return summary.envelopes.find((e) => e.envelope.id === envelopeId);
}
