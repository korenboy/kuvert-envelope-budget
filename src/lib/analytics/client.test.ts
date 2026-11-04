/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createMemoryAdapter, type AnalyticsAdapter } from './adapter.ts';
import { createAnalyticsClient, MAX_BUFFER, toReportableError, toWireParams } from './client.ts';

function enabledClient() {
  const adapter = createMemoryAdapter();
  const client = createAnalyticsClient(adapter);
  return { adapter, client };
}

test('booleans are sent as "true" / "false" strings, numbers and strings unchanged', async () => {
  const { adapter, client } = enabledClient();
  await client.setCollectionEnabled(true);
  client.track({ name: 'face_id_unlock', params: { success: true } });
  client.track({ name: 'csv_export', params: { rows_bucket: '1-50', success: false } });
  client.track({ name: 'month_navigate', params: { direction: 'prev', months_from_current: -2 } });
  client.track({ name: 'contact_tap' });
  const events = adapter.calls.filter((c) => c.type === 'event');
  assert.deepEqual(events, [
    { type: 'event', name: 'face_id_unlock', params: { success: 'true' } },
    { type: 'event', name: 'csv_export', params: { rows_bucket: '1-50', success: 'false' } },
    { type: 'event', name: 'month_navigate', params: { direction: 'prev', months_from_current: -2 } },
    { type: 'event', name: 'contact_tap', params: undefined },
  ]);
});

test('toWireParams caps strings at 100 chars and drops non-finite numbers', () => {
  assert.deepEqual(toWireParams({ a: 'x'.repeat(150), b: Number.NaN, c: undefined }), { a: 'x'.repeat(100), b: 0 });
  assert.equal(toWireParams(undefined), undefined);
});

test('events are buffered until the setting is applied, then flushed in order', async () => {
  const adapter = createMemoryAdapter();
  const client = createAnalyticsClient(adapter);
  assert.equal(client.collectionState(), 'pending');
  client.track({ name: 'onboarding_start' });
  client.trackScreen('onboarding_welcome');
  assert.equal(adapter.calls.length, 0);
  await client.setCollectionEnabled(true);
  assert.equal(client.collectionState(), 'enabled');
  assert.deepEqual(
    adapter.calls.map((c) => c.type),
    ['collection', 'event', 'screen', 'log'],
  );
  assert.deepEqual(adapter.eventNames(), ['onboarding_start']);
});

test('opt-out: buffered and later events are dropped, native collection switched off', async () => {
  const adapter = createMemoryAdapter();
  const client = createAnalyticsClient(adapter);
  client.track({ name: 'onboarding_start' });
  client.recordError(new Error('boom'), 'unknown');
  await client.setCollectionEnabled(false);
  client.track({ name: 'contact_tap' });
  client.breadcrumb('x');
  client.setUserProperties({ is_pro: 'false' });
  client.setCrashKeys({ is_pro: false });
  assert.deepEqual(adapter.calls, [{ type: 'collection', enabled: false }]);
  assert.equal(client.collectionState(), 'disabled');
});

test('turning analytics off: the off event goes out first, nothing after', async () => {
  const { adapter, client } = enabledClient();
  await client.setCollectionEnabled(true);
  client.track({ name: 'settings_change', params: { setting: 'analytics', value: 'off' } });
  await client.setCollectionEnabled(false);
  client.track({ name: 'contact_tap' });
  assert.deepEqual(adapter.eventNames(), ['settings_change']);
  await client.setCollectionEnabled(true);
  client.track({ name: 'settings_change', params: { setting: 'analytics', value: 'on' } });
  assert.deepEqual(adapter.eventNames(), ['settings_change', 'settings_change']);
});

test('the buffer is capped', async () => {
  const adapter = createMemoryAdapter();
  const client = createAnalyticsClient(adapter);
  for (let i = 0; i < MAX_BUFFER + 50; i++) client.track({ name: 'contact_tap' });
  await client.setCollectionEnabled(true);
  assert.equal(adapter.eventNames().length, MAX_BUFFER);
});

test('purchase_success also logs a GA4 purchase', async () => {
  const { adapter, client } = enabledClient();
  await client.setCollectionEnabled(true);
  client.track({
    name: 'purchase_success',
    params: { source: 'settings', product_id: 'kuvert_pro_lifetime', price: 14.99, currency: 'USD' },
  });
  const purchase = adapter.calls.find((c) => c.type === 'purchase');
  assert.deepEqual(purchase, {
    type: 'purchase',
    purchase: { value: 14.99, currency: 'USD', productId: 'kuvert_pro_lifetime' },
  });
});

test('user properties and crash keys: undefined dropped, booleans stringified', async () => {
  const { adapter, client } = enabledClient();
  await client.setCollectionEnabled(true);
  client.setUserProperties({ is_pro: 'true', currency: undefined });
  client.setCrashKeys({ is_pro: true, app_variant: 'production', locale: 'en-US' });
  client.setUserProperties({});
  assert.deepEqual(adapter.calls.slice(1), [
    { type: 'user_properties', properties: { is_pro: 'true' } },
    { type: 'crash_keys', keys: { is_pro: 'true', app_variant: 'production', locale: 'en-US' } },
  ]);
});

test('never throws, even when the adapter throws or rejects', async () => {
  const throwing: AnalyticsAdapter = {
    kind: 'memory',
    logEvent: () => {
      throw new Error('native crash');
    },
    logScreenView: () => Promise.reject(new Error('rejected')),
    logPurchase: () => {
      throw new Error('x');
    },
    setUserProperties: () => Promise.reject(new Error('x')),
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
  client.track({ name: 'contact_tap' });
  client.trackScreen('envelopes');
  client.setUserProperties({ is_pro: 'true' });
  client.setCrashKeys({ is_pro: true });
  client.breadcrumb('x');
  client.recordError('a string', 'unknown');
  client.track({
    name: 'purchase_success',
    params: { source: 'settings', product_id: 'p', price: 1, currency: 'USD' },
  });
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

test('toReportableError strips messages of typed errors, wraps non-errors', () => {
  class CodedError extends Error {
    code = 'not_found';
  }
  const coded = new CodedError('Envelope "Groceries" not found');
  coded.name = 'DataError';
  const clean = toReportableError(coded, 'not_found');
  assert.equal(clean.message, 'not_found');
  assert.equal(clean.name, 'DataError');
  assert.ok(!(clean.stack ?? '').includes('Groceries'));

  const plain = new TypeError('undefined is not a function');
  assert.equal(toReportableError(plain, 'render'), plain);

  const wrapped = toReportableError({ secret: 'payee' }, 'unknown');
  assert.ok(wrapped instanceof Error);
  assert.ok(!wrapped.message.includes('payee'));
});
