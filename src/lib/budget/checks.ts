// Archive / delete preconditions (SPEC §3 rules 9, 10) and amount caps (rule 12).
import type { BudgetData, Id } from '../data/types.ts';
import { MAX_AMOUNT_MINOR, MIN_AMOUNT_MINOR } from '../data/types.ts';
import { envelopeAllTimeAvailable } from './month.ts';
import type { ArchiveCheck, DeleteCheck } from './types.ts';

/** Archiving needs an all-time available balance of exactly 0 (any month, future ones too). */
export function canArchive(data: BudgetData, envelopeId: Id): ArchiveCheck {
  const availableMinor = envelopeAllTimeAvailable(data, envelopeId);
  return availableMinor === 0 ? { ok: true } : { ok: false, reason: 'has_balance', availableMinor };
}

/** Deleting needs no transaction and no assignment referencing the envelope. */
export function canDelete(data: BudgetData, envelopeId: Id): DeleteCheck {
  const used =
    data.transactions.some((t) => t.envelopeId === envelopeId) || data.assignments.some((a) => a.envelopeId === envelopeId);
  return used ? { ok: false, reason: 'has_history' } : { ok: true };
}

/** Integer 1..999,999,999. */
export function isValidAmount(minor: number): boolean {
  return Number.isInteger(minor) && minor >= MIN_AMOUNT_MINOR && minor <= MAX_AMOUNT_MINOR;
}

/** Signed assignment amount: non-zero integer with |amount| ≤ 999,999,999. */
export function isValidSignedAmount(minor: number): boolean {
  return Number.isInteger(minor) && minor !== 0 && Math.abs(minor) <= MAX_AMOUNT_MINOR;
}
