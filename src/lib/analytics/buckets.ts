// Amount / rows / envelope-count buckets (ANALYTICS §5). Pure module: amounts never leave the
// device, only these buckets do.
import { toMajorUnits } from '../money/index.ts';
import type { AmountBucket, EnvelopeCountBucket, RowsBucket } from './events.ts';

/**
 * Bucket of an amount in the budget currency's major units (pass major units: dollars, not
 * cents). Lower bounds are inclusive: 9.99 → '0-10', 10 → '10-50', 5000 → '5k+'. The sign is
 * ignored; non-finite input falls into the lowest bucket.
 */
export function amountBucket(majorUnits: number): AmountBucket {
  const v = Math.abs(majorUnits);
  if (!Number.isFinite(v) || v < 10) return '0-10';
  if (v < 50) return '10-50';
  if (v < 200) return '50-200';
  if (v < 1000) return '200-1k';
  if (v < 5000) return '1k-5k';
  return '5k+';
}

/** amountBucket for an amount in integer minor units of `currency` (cents for USD, yen for JPY). */
export function amountBucketFromMinor(minor: number, currency: string): AmountBucket {
  return amountBucket(toMajorUnits(minor, currency));
}

/** Rows bucket: '0', '1-50', '51-500', '500+' (= 501 and more). */
export function rowsBucket(rows: number): RowsBucket {
  if (!(rows > 0)) return '0';
  if (rows <= 50) return '1-50';
  if (rows <= 500) return '51-500';
  return '500+';
}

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
