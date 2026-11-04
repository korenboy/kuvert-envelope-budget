// Envelope engine input/output types. CONTRACT (lead). The engine (src/lib/budget/*.ts,
// agent A) is pure TypeScript: no React Native, Expo or SQLite imports. All balances are
// derived from BudgetData, never stored (SPEC §3).
import type { BudgetData, Envelope, Id, MinorUnits, YearMonth } from '../data/types.ts';

export type { BudgetData };

/** One envelope as seen in month M (SPEC §3.5, §3.7). */
export type EnvelopeMonth = {
  envelope: Envelope;
  /** Sum of this month's assignments (signed). */
  assignedMinor: MinorUnits;
  /** Sum of this month's expenses (positive). */
  spentMinor: MinorUnits;
  /** Available at the end of the previous month (may be negative). */
  rolloverMinor: MinorUnits;
  /** rollover + assigned − spent = available as of M (rule 5). May be negative. */
  availableMinor: MinorUnits;
  targetMinor: MinorUnits | null;
  /** available / max(target, assigned this month + rollover), clamped 0..1; 0 when the denominator ≤ 0. */
  fill: number;
  /** availableMinor < 0. */
  overspent: boolean;
  /** max(0, target − assigned this month); 0 without a target (rule 8). */
  toTargetMinor: MinorUnits;
};

/** Month M for the whole budget. */
export type MonthSummary = {
  month: YearMonth;
  /** Rule 6: income dated ≤ end of M − assignments with month ≤ M. May be negative. */
  readyToAssignMinor: MinorUnits;
  /** Income dated in M. */
  incomeMinor: MinorUnits;
  /** Sum of all assignments in M (signed). */
  assignedMinor: MinorUnits;
  /** Sum of expenses dated in M. */
  spentMinor: MinorUnits;
  /** Active (non-archived) envelopes in sort order. */
  envelopes: EnvelopeMonth[];
  overspentCount: number;
};

export type Allocation = { envelopeId: Id; amountMinor: MinorUnits };

/**
 * Result of "Fill to target" / "Fill all to target" / "Fill evenly" (rule 8).
 * 'filled' = every requested gap fully covered; 'partial' = RTA ran out part-way;
 * 'no_money' = RTA ≤ 0, nothing allocated (the UI shows an explanation).
 * 'nothing_to_fill' = no gaps (all targets met or no targets).
 */
export type FillResult = 'filled' | 'partial' | 'no_money' | 'nothing_to_fill';

export type FillPlan = {
  allocations: Allocation[];
  totalMinor: MinorUnits;
  result: FillResult;
};

export type ArchiveCheck =
  | { ok: true }
  | { ok: false; reason: 'has_balance'; availableMinor: MinorUnits };

export type DeleteCheck = { ok: true } | { ok: false; reason: 'has_history' };

/**
 * The engine API agent A implements in src/lib/budget/index.ts (all pure):
 *
 *   computeMonth(data: BudgetData, month: YearMonth): MonthSummary
 *   envelopeAvailable(data: BudgetData, envelopeId: Id, month: YearMonth): MinorUnits
 *   envelopeAllTimeAvailable(data: BudgetData, envelopeId: Id): MinorUnits
 *   readyToAssign(data: BudgetData, month: YearMonth): MinorUnits
 *   planFillToTarget(summary: MonthSummary, envelopeId: Id): FillPlan
 *   planFillAllToTarget(summary: MonthSummary): FillPlan   // sort order until RTA runs out
 *   planFillEvenly(rtaMinor: MinorUnits, envelopeIds: readonly Id[]): FillPlan  // remainder cents to the first envelopes
 *   canArchive(data: BudgetData, envelopeId: Id): ArchiveCheck
 *   canDelete(data: BudgetData, envelopeId: Id): DeleteCheck
 *   isValidAmount(minor: number): boolean      // integer 1..999,999,999
 */
export type EngineApi = {
  computeMonth(data: BudgetData, month: YearMonth): MonthSummary;
  envelopeAvailable(data: BudgetData, envelopeId: Id, month: YearMonth): MinorUnits;
  envelopeAllTimeAvailable(data: BudgetData, envelopeId: Id): MinorUnits;
  readyToAssign(data: BudgetData, month: YearMonth): MinorUnits;
  planFillToTarget(summary: MonthSummary, envelopeId: Id): FillPlan;
  planFillAllToTarget(summary: MonthSummary): FillPlan;
  planFillEvenly(rtaMinor: MinorUnits, envelopeIds: readonly Id[]): FillPlan;
  canArchive(data: BudgetData, envelopeId: Id): ArchiveCheck;
  canDelete(data: BudgetData, envelopeId: Id): DeleteCheck;
  isValidAmount(minor: number): boolean;
};
