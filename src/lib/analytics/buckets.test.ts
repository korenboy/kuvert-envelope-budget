/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  amountBucket,
  amountBucketFromMinor,
  envelopeCountBucket,
  isEnvelopesOverThreshold,
  isHistoryOverThreshold,
  rowsBucket,
} from './buckets.ts';

test('amountBucket boundaries (major units, lower bound inclusive)', () => {
  const cases: [number, string][] = [
    [0, '0-10'],
    [9.99, '0-10'],
    [10, '10-50'],
    [49.99, '10-50'],
    [50, '50-200'],
    [199.99, '50-200'],
    [200, '200-1k'],
    [999.99, '200-1k'],
    [1000, '1k-5k'],
    [4999.99, '1k-5k'],
    [5000, '5k+'],
    [9_999_999.99, '5k+'],
  ];
  for (const [input, expected] of cases) assert.equal(amountBucket(input), expected, String(input));
});

test('amountBucket ignores the sign and handles non-finite input', () => {
  assert.equal(amountBucket(-75), '50-200');
  assert.equal(amountBucket(-0), '0-10');
  assert.equal(amountBucket(Number.NaN), '0-10');
  assert.equal(amountBucket(Number.POSITIVE_INFINITY), '0-10');
});

test('amountBucketFromMinor converts minor units of the currency', () => {
  assert.equal(amountBucketFromMinor(999, 'USD'), '0-10');
  assert.equal(amountBucketFromMinor(1000, 'USD'), '10-50');
  assert.equal(amountBucketFromMinor(500_000, 'USD'), '5k+');
  assert.equal(amountBucketFromMinor(499_999, 'USD'), '1k-5k');
  // JPY has no minor digits: 1000 yen is 1000 major units.
  assert.equal(amountBucketFromMinor(1000, 'JPY'), '1k-5k');
  assert.equal(amountBucketFromMinor(-2_000, 'EUR'), '10-50');
});

test('rowsBucket boundaries', () => {
  const cases: [number, string][] = [
    [-1, '0'],
    [0, '0'],
    [1, '1-50'],
    [50, '1-50'],
    [51, '51-500'],
    [500, '51-500'],
    [501, '500+'],
    [100_000, '500+'],
  ];
  for (const [input, expected] of cases) assert.equal(rowsBucket(input), expected, String(input));
});

test('envelopeCountBucket boundaries', () => {
  const cases: [number, string][] = [
    [0, '0'],
    [1, '1-5'],
    [5, '1-5'],
    [6, '6-10'],
    [10, '6-10'],
    [11, '11-20'],
    [20, '11-20'],
    [21, '21+'],
    [500, '21+'],
  ];
  for (const [input, expected] of cases) assert.equal(envelopeCountBucket(input), expected, String(input));
});

test('feature_used envelopes_over_10: the 11th active envelope and beyond', () => {
  assert.equal(isEnvelopesOverThreshold(0), false);
  assert.equal(isEnvelopesOverThreshold(10), false);
  assert.equal(isEnvelopesOverThreshold(11), true);
  assert.equal(isEnvelopesOverThreshold(40), true);
});

test('feature_used history_over_2_months: 3 or more months back; future never counts', () => {
  assert.equal(isHistoryOverThreshold(0), false);
  assert.equal(isHistoryOverThreshold(-2), false);
  assert.equal(isHistoryOverThreshold(-3), true);
  assert.equal(isHistoryOverThreshold(-24), true);
  assert.equal(isHistoryOverThreshold(5), false);
});
