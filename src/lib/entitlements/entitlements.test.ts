/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { PAYWALL_SOURCES } from '../analytics/events.ts';
import {
  canCreateEnvelope,
  canViewMonth,
  COMING_SOON_FEATURES,
  FEATURE_PAYWALL_SOURCE,
  FEATURES,
  FREE_ENVELOPE_LIMIT,
  FREE_HISTORY_MONTHS_BACK,
  hasFeature,
  type Feature,
} from './index.ts';

const FREE = { isPro: false };
const PRO = { isPro: true };

test('free limits match SPEC §5', () => {
  assert.equal(FREE_ENVELOPE_LIMIT, 10);
  assert.equal(FREE_HISTORY_MONTHS_BACK, 2);
});

test('hasFeature: Pro has every feature, free has none', () => {
  for (const f of FEATURES) {
    assert.equal(hasFeature(PRO, f), true, f);
    assert.equal(hasFeature(FREE, f), false, f);
  }
});

test('hasFeature rejects unknown features even for Pro', () => {
  assert.equal(hasFeature(PRO, 'teleport' as Feature), false);
});

test('canCreateEnvelope: free up to 10 active envelopes, Pro unlimited', () => {
  assert.equal(canCreateEnvelope(FREE, 0), true);
  assert.equal(canCreateEnvelope(FREE, 9), true);
  assert.equal(canCreateEnvelope(FREE, 10), false);
  assert.equal(canCreateEnvelope(FREE, 11), false);
  assert.equal(canCreateEnvelope(PRO, 10), true);
  assert.equal(canCreateEnvelope(PRO, 1000), true);
});

test('canViewMonth: free sees current + 2 previous months and the future; Pro everything', () => {
  assert.equal(canViewMonth(FREE, -3), true);
  assert.equal(canViewMonth(FREE, 0), true);
  assert.equal(canViewMonth(FREE, 1), true);
  assert.equal(canViewMonth(FREE, 2), true);
  assert.equal(canViewMonth(FREE, 3), false);
  assert.equal(canViewMonth(FREE, 24), false);
  assert.equal(canViewMonth(PRO, 3), true);
  assert.equal(canViewMonth(PRO, 120), true);
});

test('FEATURE_PAYWALL_SOURCE: every feature maps to a valid paywall source', () => {
  assert.deepEqual(Object.keys(FEATURE_PAYWALL_SOURCE).sort(), [...FEATURES].sort());
  for (const f of FEATURES) assert.ok(PAYWALL_SOURCES.includes(FEATURE_PAYWALL_SOURCE[f]), f);
  assert.equal(FEATURE_PAYWALL_SOURCE.unlimited_envelopes, 'envelope_limit');
  assert.equal(FEATURE_PAYWALL_SOURCE.full_history, 'history_limit');
  assert.equal(FEATURE_PAYWALL_SOURCE.face_id_lock, 'face_id');
  assert.equal(FEATURE_PAYWALL_SOURCE.csv_export, 'csv_export');
});

test('coming-soon features are the v1.1 ones', () => {
  assert.deepEqual([...COMING_SOON_FEATURES].sort(), ['csv_import', 'recurring', 'widgets']);
  for (const f of COMING_SOON_FEATURES) assert.ok(FEATURES.includes(f));
});
