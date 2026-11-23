// Envelope-count bucket and feature_used thresholds (ANALYTICS §5). Pure module. Amounts are never
// sent, not even as buckets (1.0.1 catalog).
import type { EnvelopeCountBucket } from './events.ts';

/** Envelope-count bucket: '0', '1-5', '6-10', '11-20', '21+'. */
export function envelopeCountBucket(count: number): EnvelopeCountBucket {
  if (!(count > 0)) return '0';
  if (count <= 5) return '1-5';
  if (count <= 10) return '6-10';
  if (count <= 20) return '11-20';
  return '21+';
}

// ---------- feature_used thresholds (ANALYTICS §3.5) ----------
// Measurement only: v1.0 has no limits. These say when a use counts as `envelopes_over_10` /
// `history_over_2_months`, so v1.1 can see how many people go past the old free-plan sizes.

/** Active envelopes above this count make a create/restore count as `envelopes_over_10`. */
export const ENVELOPES_USAGE_THRESHOLD = 10;
/** Opening a month more than this many months before the current one counts as `history_over_2_months`. */
export const HISTORY_USAGE_MONTHS_BACK = 2;

/** True when `activeCount` active envelopes (after the create/restore) is past the threshold. */
export function isEnvelopesOverThreshold(activeCount: number): boolean {
  return activeCount > ENVELOPES_USAGE_THRESHOLD;
}

/** True when the month `monthsFromCurrent` (negative = past, 0 = current) is past the threshold. */
export function isHistoryOverThreshold(monthsFromCurrent: number): boolean {
  return -monthsFromCurrent > HISTORY_USAGE_MONTHS_BACK;
}
