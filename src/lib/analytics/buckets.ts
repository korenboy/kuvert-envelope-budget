// Amount / rows / envelope-count buckets (ANALYTICS §5). STUB — agent C implements + tests.
import type { AmountBucket, EnvelopeCountBucket, RowsBucket } from './events.ts';

/** Bucket of an amount in the budget currency's major units (pass major units). */
export function amountBucket(majorUnits: number): AmountBucket {
  const v = Math.abs(majorUnits);
  if (v < 10) return '0-10';
  if (v < 50) return '10-50';
  if (v < 200) return '50-200';
  if (v < 1000) return '200-1k';
  if (v < 5000) return '1k-5k';
  return '5k+';
}

export function rowsBucket(rows: number): RowsBucket {
  if (rows <= 0) return '0';
  if (rows <= 50) return '1-50';
  if (rows <= 500) return '51-500';
  return '500+';
}

export function envelopeCountBucket(count: number): EnvelopeCountBucket {
  if (count <= 0) return '0';
  if (count <= 5) return '1-5';
  if (count <= 10) return '6-10';
  if (count <= 20) return '11-20';
  return '21+';
}
