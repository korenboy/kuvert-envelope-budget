// Envelope engine public API. STUB from P0.5 — agent A implements it (signatures in ./types.ts).
import type { BudgetData, Id, MinorUnits, YearMonth } from '../data/types.ts';
import type { ArchiveCheck, DeleteCheck, FillPlan, MonthSummary } from './types.ts';

export type * from './types.ts';

const emptyPlan: FillPlan = { allocations: [], totalMinor: 0, result: 'nothing_to_fill' };

export function computeMonth(_data: BudgetData, month: YearMonth): MonthSummary {
  return { month, readyToAssignMinor: 0, incomeMinor: 0, assignedMinor: 0, spentMinor: 0, envelopes: [], overspentCount: 0 };
}
export function envelopeAvailable(_data: BudgetData, _envelopeId: Id, _month: YearMonth): MinorUnits {
  return 0;
}
export function envelopeAllTimeAvailable(_data: BudgetData, _envelopeId: Id): MinorUnits {
  return 0;
}
export function readyToAssign(_data: BudgetData, _month: YearMonth): MinorUnits {
  return 0;
}
export function planFillToTarget(_summary: MonthSummary, _envelopeId: Id): FillPlan {
  return emptyPlan;
}
export function planFillAllToTarget(_summary: MonthSummary): FillPlan {
  return emptyPlan;
}
export function planFillEvenly(_rtaMinor: MinorUnits, _envelopeIds: readonly Id[]): FillPlan {
  return emptyPlan;
}
export function canArchive(_data: BudgetData, _envelopeId: Id): ArchiveCheck {
  return { ok: true };
}
export function canDelete(_data: BudgetData, _envelopeId: Id): DeleteCheck {
  return { ok: true };
}
export function isValidAmount(minor: number): boolean {
  return Number.isInteger(minor) && minor >= 1 && minor <= 999_999_999;
}
