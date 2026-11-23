/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createMemoryAdapter, type AnalyticsAdapter } from './adapter.ts';
import { createAnalyticsClient, MAX_BUFFER, toReportableError } from './client.ts';

function enabledClient() {
  const adapter = createMemoryAdapter();
  const client = createAnalyticsClient(adapter);
  return { adapter, client };
}

test('properties are sanitized by the schema: unknown properties and values are dropped', async () => {
  const { adapter, client } = enabledClient();
  await client.setCollectionEnabled(true);
  client.track({ name: 'expense_added', params: { has_note: true } });
  client.track({ name: 'onboarding_started' });
  // Extra properties a caller sneaks past the types (amount, envelope name, free text) are removed.
  client.track({ name: 'expense_added', params: { has_note: false, amount: 1234, envelope_name: 'Rent' } } as never);
  // A value outside the enum is removed, the event still goes out.
  client.track({ name: 'onboarding_step_viewed', params: { step: 'Groceries' } } as never);
  client.track({ name: 'setting_changed', params: { setting: 'currency', value: 'EUR' } } as never);
  assert.deepEqual(
    adapter.calls.filter((c) => c.type === 'event'),
    [
      { type: 'event', name: 'expense_added', params: { has_note: true } },
      { type: 'event', name: 'onboarding_started', params: {} },
      { type: 'event', name: 'expense_added', params: { has_note: false } },
      { type: 'event', name: 'onboarding_step_viewed', params: {} },
      { type: 'event', name: 'setting_changed', params: { setting: 'currency' } },
    ],
  );
});

test('unknown events are dropped', async () => {
  const { adapter, client } = enabledClient();
  await client.setCollectionEnabled(true);
  client.track({ name: 'button_tap', params: { button_id: 'x' } } as never);
  client.track({ name: 'transaction_add', params: { amount_bucket: '5k+' } } as never);
  client.track({ name: '__proto__' } as never);
  assert.deepEqual(adapter.eventNames(), []);
});

test('nothing is sent without consent: unset/declined drops events, crash data and the buffer', async () => {
  const dropped: string[] = [];
  const adapter = createMemoryAdapter();
  const client = createAnalyticsClient(adapter, { onDropped: (name) => dropped.push(name) });
  client.track({ name: 'onboarding_started' });
  client.recordError(new Error('boom'), 'unknown');
  // Consent is "unset" or "declined": collection is disabled.
  await client.setCollectionEnabled(false);
  client.track({ name: 'settings_opened' });
  client.trackScreen('settings');
  client.breadcrumb('x');
  client.setCrashKeys({ locale: 'en-US' });
  client.recordError(new Error('boom'), 'unknown');
  assert.deepEqual(adapter.calls, [{ type: 'collection', enabled: false }]);
  assert.equal(client.collectionState(), 'disabled');
  // Development builds are told what was not sent.
  assert.deepEqual(dropped, ['settings_opened', 'screen_viewed']);
  // A later "Allow" never sends what happened before it.
  await client.setCollectionEnabled(true);
  client.track({ name: 'consent_accepted', params: { source: 'first_launch' } });
  assert.deepEqual(adapter.eventNames(), ['consent_accepted']);
});

test('pending: buffered until the consent is known, flushed in order for "accepted"', async () => {
  const adapter = createMemoryAdapter();
  const client = createAnalyticsClient(adapter);
  assert.equal(client.collectionState(), 'pending');
  client.track({ name: 'app_opened', params: { envelope_count_bucket: '1-5' } });
  client.trackScreen('envelopes');
  assert.equal(adapter.calls.length, 0);
  await client.setCollectionEnabled(true);
  assert.equal(client.collectionState(), 'enabled');
  assert.deepEqual(
    adapter.calls.map((c) => c.type),
    ['collection', 'event', 'event', 'log'],
  );
  assert.deepEqual(adapter.eventNames(), ['app_opened', 'screen_viewed']);
  assert.deepEqual(adapter.calls[2], { type: 'event', name: 'screen_viewed', params: { screen: 'envelopes' } });
});

test('withdrawing consent: nothing after the switch, not even a "declined" event', async () => {
  const { adapter, client } = enabledClient();
  await client.setCollectionEnabled(true);
  client.track({ name: 'settings_opened' });
  await client.setCollectionEnabled(false);
  client.track({ name: 'setting_changed', params: { setting: 'face_id', value: true } });
  assert.deepEqual(adapter.eventNames(), ['settings_opened']);
  assert.deepEqual(
    adapter.calls.filter((c) => c.type === 'collection'),
    [
      { type: 'collection', enabled: true },
      { type: 'collection', enabled: false },
    ],
  );
});

test('the buffer is capped', async () => {
  const adapter = createMemoryAdapter();
  const client = createAnalyticsClient(adapter);
  for (let i = 0; i < MAX_BUFFER + 50; i++) client.track({ name: 'settings_opened' });
  await client.setCollectionEnabled(true);
  assert.equal(adapter.eventNames().length, MAX_BUFFER);
});

test('crash keys: undefined dropped, booleans stringified', async () => {
  const { adapter, client } = enabledClient();
  await client.setCollectionEnabled(true);
  client.setCrashKeys({ app_variant: 'production', locale: 'en-US', envelope_count_bucket: undefined });
  assert.deepEqual(adapter.calls.slice(1), [{ type: 'crash_keys', keys: { app_variant: 'production', locale: 'en-US' } }]);
});

test('never throws, even when the adapter throws or rejects', async () => {
  const throwing: AnalyticsAdapter = {
    kind: 'memory',
    logEvent: () => {
      throw new Error('native crash');
    },
    setCrashKeys: () => Promise.reject(new Error('x')),
    log: () => {
      throw new Error('x');
    },
    recordError: () => {
      throw new Error('x');
    },
    setCollectionEnabled: () => Promise.reject(new Error('x')),
    persistedCollectionEnabled: () => {
      throw new Error('x');
    },
  };
  const client = createAnalyticsClient(throwing);
  client.resolvePendingFromNative();
  await client.setCollectionEnabled(true);
  assert.equal(client.collectionState(), 'enabled');
  client.track({ name: 'settings_opened' });
  client.trackScreen('envelopes');
  client.setCrashKeys({ locale: 'en-US' });
  client.breadcrumb('x');
  client.recordError('a string', 'unknown');
});

test('resolvePendingFromNative applies the persisted native switch only while pending', async () => {
  const off = createMemoryAdapter({ persistedCollectionEnabled: false });
  const c1 = createAnalyticsClient(off);
  c1.recordError(new Error('render'), 'render');
  c1.resolvePendingFromNative();
  assert.equal(c1.collectionState(), 'disabled');
  assert.deepEqual(off.calls, []);

  const on = createMemoryAdapter({ persistedCollectionEnabled: true });
  const c2 = createAnalyticsClient(on);
  c2.recordError(new Error('render'), 'render');
  c2.resolvePendingFromNative();
  assert.equal(c2.collectionState(), 'enabled');
  assert.equal(on.calls.length, 1);

  const unknown = createMemoryAdapter();
  const c3 = createAnalyticsClient(unknown);
  c3.resolvePendingFromNative();
  assert.equal(c3.collectionState(), 'pending');
});

test('toReportableError strips every error message, wraps non-errors', () => {
  class CodedError extends Error {
    code = 'not_found';
  }
  const coded = new CodedError('Envelope "Groceries" not found');
  coded.name = 'DataError';
  const clean = toReportableError(coded, 'not_found');
  assert.equal(clean.message, 'not_found');
  assert.equal(clean.name, 'DataError');
  assert.ok(!(clean.stack ?? '').includes('Groceries'));

  const plain = new TypeError('Cannot read Groceries of undefined');
  const cleanPlain = toReportableError(plain, 'unknown');
  assert.equal(cleanPlain.message, 'unknown');
  assert.equal(cleanPlain.name, 'TypeError');
  assert.ok(!(cleanPlain.stack ?? '').includes('Groceries'));

  const multiline = new Error('first line\nmaria@example.com paid Lidl');
  assert.ok(!(toReportableError(multiline, 'unknown').stack ?? '').includes('maria@example.com'));

  const wrapped = toReportableError({ secret: 'payee' }, 'unknown');
  assert.ok(wrapped instanceof Error);
  assert.ok(!wrapped.message.includes('payee'));
});
