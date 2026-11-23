/// <reference types="node" />
// The 1.0.1 event catalog and its privacy rules (ANALYTICS §1–§3).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { APP_ERROR_CODES } from '../errors/index.ts';
import { ONBOARDING_STEPS, USED_FEATURES } from './events.ts';
import { EVENT_SCHEMA, sanitizeEvent } from './schema.ts';

/** The owner's 1.0.1 catalog + feature_used (kept 2026-11-23). Adding an event needs the owner. */
const CATALOG = [
  'app_opened',
  'consent_accepted',
  'onboarding_started',
  'onboarding_step_viewed',
  'onboarding_completed',
  'onboarding_skipped',
  'envelope_created',
  'envelope_edited',
  'envelope_archived_or_deleted',
  'income_added',
  'funds_assigned_to_envelope',
  'expense_added',
  'transfer_between_envelopes',
  'transaction_edited',
  'transaction_deleted',
  'screen_viewed',
  'settings_opened',
  'setting_changed',
  'error_shown',
  'feature_used',
];

/** Property names that could carry personal or financial data: never in the schema. */
const FORBIDDEN_PROPERTY = /amount|name$|^name|payee|merchant|note$|notes|date|email|text|currency|balance|id$/;

const NAME = /^[a-z][a-z0-9_]{0,39}$/;

test('the schema is exactly the catalog', () => {
  assert.deepEqual(Object.keys(EVENT_SCHEMA).sort(), [...CATALOG].sort());
});

test('consent_shown and a declined event do not exist (nothing may be sent before consent)', () => {
  for (const name of ['consent_shown', 'consent_declined', 'consent_withdrawn']) {
    assert.equal(sanitizeEvent(name, {}), null, name);
  }
});

test('event and property names are short snake_case', () => {
  for (const [event, rules] of Object.entries(EVENT_SCHEMA)) {
    assert.match(event, NAME, event);
    for (const prop of Object.keys(rules)) assert.match(prop, NAME, `${event}.${prop}`);
  }
});

test('no property can carry amounts, names, notes, payees, dates or free text', () => {
  for (const [event, rules] of Object.entries(EVENT_SCHEMA)) {
    for (const [prop, rule] of Object.entries(rules)) {
      // has_note is a boolean (is there a note), never the note itself.
      if (prop !== 'has_note') assert.ok(!FORBIDDEN_PROPERTY.test(prop), `${event}.${prop} looks like personal data`);
      assert.ok(rule.type === 'enum' || rule.type === 'boolean', `${event}.${prop}: only enums and booleans`);
      if (rule.type === 'enum') {
        assert.ok(rule.values.length > 0, `${event}.${prop}: empty enum`);
        for (const v of rule.values) assert.ok(v.length <= 40 && /^[a-z0-9_+-]+$/.test(v), `${event}.${prop}: ${v}`);
      }
    }
  }
});

test('enum tables match the typed constants', () => {
  const values = (event: keyof typeof EVENT_SCHEMA, prop: string) => {
    const rule = (EVENT_SCHEMA[event] as Record<string, { type: string; values?: readonly string[] }>)[prop];
    return [...(rule.values ?? [])].sort();
  };
  assert.deepEqual(values('onboarding_step_viewed', 'step'), [...ONBOARDING_STEPS].sort());
  assert.deepEqual(values('onboarding_skipped', 'step'), [...ONBOARDING_STEPS].sort());
  assert.deepEqual(values('feature_used', 'feature'), [...USED_FEATURES].sort());
  assert.deepEqual(values('error_shown', 'code'), [...APP_ERROR_CODES].sort());
  assert.deepEqual(values('app_opened', 'envelope_count_bucket'), ['0', '1-5', '11-20', '21+', '6-10']);
  assert.deepEqual(values('consent_accepted', 'source'), ['first_launch', 'settings']);
  assert.deepEqual(values('setting_changed', 'setting'), ['currency', 'face_id']);
});

test('sanitizeEvent: unknown events → null; unknown properties and bad values removed', () => {
  assert.equal(sanitizeEvent('transaction_add', { amount_bucket: '5k+' }), null);
  assert.equal(sanitizeEvent(undefined, {}), null);
  assert.equal(sanitizeEvent('toString', {}), null);
  assert.equal(sanitizeEvent('constructor', {}), null);
  assert.deepEqual(sanitizeEvent('income_added', { amount: 100 }), { name: 'income_added', params: {} });
  assert.deepEqual(sanitizeEvent('expense_added', { has_note: 'true', note: 'Lidl' }), { name: 'expense_added', params: {} });
  assert.deepEqual(sanitizeEvent('expense_added', { has_note: true }), { name: 'expense_added', params: { has_note: true } });
  assert.deepEqual(sanitizeEvent('error_shown', { code: 'Envelope "Rent" not found' }), { name: 'error_shown', params: {} });
  assert.deepEqual(sanitizeEvent('error_shown', { code: 'not_found' }), { name: 'error_shown', params: { code: 'not_found' } });
  assert.deepEqual(sanitizeEvent('setting_changed', { setting: 'face_id', value: false }), {
    name: 'setting_changed',
    params: { setting: 'face_id', value: false },
  });
  assert.deepEqual(sanitizeEvent('screen_viewed', null), { name: 'screen_viewed', params: {} });
});
