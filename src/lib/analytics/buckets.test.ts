/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { envelopeCountBucket, isEnvelopesOverThreshold, isHistoryOverThreshold } from './buckets.ts';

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
