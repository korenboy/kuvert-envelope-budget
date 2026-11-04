// Envelope engine public API (SPEC §3). Pure TypeScript; signatures in ./types.ts (EngineApi).
import type { EngineApi } from './types.ts';
import { canArchive, canDelete, isValidAmount } from './checks.ts';
import { planFillAllToTarget, planFillEvenly, planFillToTarget } from './fill.ts';
import { computeMonth, envelopeAllTimeAvailable, envelopeAvailable, readyToAssign } from './month.ts';

export type * from './types.ts';
export { canArchive, canDelete, isValidAmount, isValidSignedAmount } from './checks.ts';
export { planFillAllToTarget, planFillEvenly, planFillToTarget } from './fill.ts';
export {
  compareEnvelopes,
  computeMonth,
  envelopeAllTimeAvailable,
  envelopeAvailable,
  fillRatio,
  findEnvelopeMonth,
  readyToAssign,
  toTarget,
} from './month.ts';

/** The whole engine as one object (checked against the contract). */
export const engine: EngineApi = {
  computeMonth,
  envelopeAvailable,
  envelopeAllTimeAvailable,
  readyToAssign,
  planFillToTarget,
  planFillAllToTarget,
  planFillEvenly,
  canArchive,
  canDelete,
  isValidAmount,
};
