/// <reference types="node" />
// Firebase limits for every event in the typed union (ANALYTICS §2).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { APP_ERROR_CODES } from '../errors/index.ts';
import { EVENT_PARAMS, PARAM_VALUE_TABLES, USER_PROPERTY_NAMES } from './event-params.ts';
import { EVENT_NAMES, ONBOARDING_STEPS, PAYWALL_SOURCES } from './events.ts';

const NAME = /^[a-z][a-z0-9_]*$/;
const RESERVED_PREFIX = /^(firebase_|google_|ga_)/;
// Names Firebase reserves for automatic events / its own params.
const RESERVED_EVENT_NAMES = new Set([
  'ad_activeview',
  'ad_click',
  'ad_exposure',
  'ad_impression',
  'ad_query',
  'adunit_exposure',
  'app_background',
  'app_clear_data',
  'app_exception',
  'app_remove',
  'app_store_refund',
  'app_store_subscription_cancel',
  'app_store_subscription_convert',
  'app_store_subscription_renew',
  'app_update',
  'app_upgrade',
  'dynamic_link_app_open',
  'dynamic_link_app_update',
  'dynamic_link_first_open',
  'error',
  'first_open',
  'first_visit',
  'in_app_purchase',
  'notification_dismiss',
  'notification_foreground',
  'notification_open',
  'notification_receive',
  'os_update',
  'session_start',
  'session_start_with_rollout',
  'user_engagement',
  'screen_view',
]);
const RESERVED_USER_PROPERTIES = new Set(['first_open_time', 'first_visit_time', 'last_deep_link_referrer', 'user_id', 'first_open_after_install']);

test('EVENT_PARAMS covers exactly the events in EVENT_NAMES', () => {
  assert.deepEqual(Object.keys(EVENT_PARAMS).sort(), Object.keys(EVENT_NAMES).sort());
});

test('event names: ≤ 40 chars, [a-z0-9_], no reserved prefix or name', () => {
  for (const name of Object.keys(EVENT_NAMES)) {
    assert.ok(name.length <= 40, `${name} longer than 40`);
    assert.match(name, NAME, name);
    assert.ok(!RESERVED_PREFIX.test(name), `${name} uses a reserved prefix`);
    assert.ok(!RESERVED_EVENT_NAMES.has(name), `${name} is reserved by Firebase`);
  }
});

test('params: ≤ 25 per event, names ≤ 40 chars, [a-z0-9_], no reserved prefix, no duplicates', () => {
  for (const [event, params] of Object.entries(EVENT_PARAMS)) {
    const names: readonly string[] = params;
    assert.ok(names.length <= 25, `${event} has ${names.length} params`);
    assert.equal(new Set(names).size, names.length, `${event} lists a param twice`);
    for (const p of names) {
      assert.ok(p.length <= 40, `${event}.${p} longer than 40`);
      assert.match(p, NAME, `${event}.${p}`);
      assert.ok(!RESERVED_PREFIX.test(p), `${event}.${p} uses a reserved prefix`);
    }
  }
});

test('no param can carry free text by name (privacy rules)', () => {
  const forbidden = /^(name|payee|note|amount|date|email|user_id|text|title)$/;
  for (const [event, params] of Object.entries(EVENT_PARAMS)) {
    for (const p of params as readonly string[]) assert.ok(!forbidden.test(p), `${event}.${p} looks like personal data`);
  }
});

test('string literal param values: ≤ 100 chars', () => {
  const tables: Record<string, readonly string[]> = {
    ...Object.fromEntries(Object.entries(PARAM_VALUE_TABLES).map(([k, v]) => [k, Object.keys(v)])),
    onboarding_steps: ONBOARDING_STEPS,
    paywall_sources: PAYWALL_SOURCES,
    error_codes: APP_ERROR_CODES,
  };
  for (const [table, values] of Object.entries(tables)) {
    assert.ok(values.length > 0, table);
    for (const v of values) assert.ok(v.length > 0 && v.length <= 100, `${table}: "${v}"`);
  }
});

test('screen names are snake_case identifiers', () => {
  for (const s of Object.keys(PARAM_VALUE_TABLES.screen_name)) assert.match(s, NAME, s);
});

test('runtime literal arrays match the value tables', () => {
  assert.deepEqual([...ONBOARDING_STEPS].sort(), Object.keys(PARAM_VALUE_TABLES.onboarding_step).sort());
  assert.deepEqual([...PAYWALL_SOURCES].sort(), Object.keys(PARAM_VALUE_TABLES.paywall_source).sort());
});

test('user properties: ≤ 24 chars, [a-z0-9_], not reserved, ≤ 25 in total', () => {
  const names = Object.keys(USER_PROPERTY_NAMES);
  assert.ok(names.length <= 25);
  for (const n of names) {
    assert.ok(n.length <= 24, n);
    assert.match(n, NAME, n);
    assert.ok(!RESERVED_PREFIX.test(n) && !RESERVED_USER_PROPERTIES.has(n), n);
  }
});
