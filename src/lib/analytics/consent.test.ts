/// <reference types="node" />
// Order of the consent steps (C) and the first-session app_opened (F).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createConsentActions } from './consent.ts';
import type { AnalyticsEvent } from './events.ts';

function setup(options: { persistFails?: boolean } = {}) {
  const log: string[] = [];
  const events: AnalyticsEvent[] = [];
  const actions = createConsentActions({
    setCollectionEnabled: (enabled) => {
      log.push(`collection ${enabled ? 'on' : 'off'}`);
      return Promise.resolve();
    },
    persist: (consent) => {
      log.push(`persist ${consent}`);
      return options.persistFails ? Promise.reject(new Error('disk')) : Promise.resolve();
    },
    track: (event) => {
      log.push(`track ${event.name}`);
      events.push(event);
    },
    envelopeCountBucket: () => '6-10',
  });
  return { actions, log, events };
}

test('C: decline disables collection BEFORE saving', async () => {
  const { actions, log } = setup();
  await actions.decline();
  assert.deepEqual(log, ['collection off', 'persist declined']);
});

test('C: decline with a failing save still leaves collection off, sends nothing', async () => {
  const { actions, log, events } = setup({ persistFails: true });
  await assert.rejects(actions.decline());
  assert.deepEqual(log, ['collection off', 'persist declined']);
  assert.deepEqual(events, []);
});

test('accept: collection on, save, then consent_accepted', async () => {
  const { actions, log } = setup();
  await actions.accept('settings');
  assert.deepEqual(log, ['collection on', 'persist accepted', 'track consent_accepted']);
});

test('F: Allow on the first launch sends app_opened right after consent_accepted', async () => {
  const { actions, events } = setup();
  await actions.accept('first_launch');
  assert.deepEqual(events, [
    { name: 'consent_accepted', params: { source: 'first_launch' } },
    { name: 'app_opened', params: { envelope_count_bucket: '6-10' } },
  ]);
});

test('accept with a failing save rolls collection back off and sends nothing', async () => {
  const { actions, log, events } = setup({ persistFails: true });
  await assert.rejects(actions.accept('first_launch'));
  assert.deepEqual(log, ['collection on', 'persist accepted', 'collection off']);
  assert.deepEqual(events, []);
});

test('F9-1: a fast off -> on never interleaves; the last tap wins in both the gate and the saved value', async () => {
  const log: string[] = [];
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const actions = createConsentActions({
    // off is slow (optOut + deleteUnsentReports), on is fast: the old code finished "on" first.
    setCollectionEnabled: async (enabled) => {
      log.push(`collection ${enabled ? 'on' : 'off'} start`);
      await sleep(enabled ? 1 : 30);
      log.push(`collection ${enabled ? 'on' : 'off'} done`);
    },
    persist: async (consent) => {
      log.push(`persist ${consent}`);
    },
    track: () => {},
    envelopeCountBucket: () => '0',
  });
  const first = actions.decline();
  const second = actions.accept('settings');
  await Promise.all([first, second]);
  assert.deepEqual(log, [
    'collection off start',
    'collection off done',
    'persist declined',
    'collection on start',
    'collection on done',
    'persist accepted',
  ]);
});

test('F9-1: a failed action does not block the next one', async () => {
  let persistCalls = 0;
  const log: string[] = [];
  const actions = createConsentActions({
    setCollectionEnabled: async (enabled) => {
      log.push(`collection ${enabled ? 'on' : 'off'}`);
    },
    persist: async (consent) => {
      if (++persistCalls === 1) throw new Error('disk');
      log.push(`persist ${consent}`);
    },
    track: () => {},
    envelopeCountBucket: () => '0',
  });
  const first = actions.decline();
  const second = actions.accept('settings');
  await assert.rejects(first);
  await second;
  assert.deepEqual(log, ['collection off', 'collection on', 'persist accepted']);
});

test('F9-1: a double fast tap on Allow sends consent_accepted once and runs the steps once', async () => {
  const { actions, log } = setup();
  const a = actions.accept('settings');
  const b = actions.accept('settings');
  await Promise.all([a, b]);
  assert.deepEqual(log, ['collection on', 'persist accepted', 'track consent_accepted']);
});

test('F9-1: the queue is shared across hook instances (two createConsentActions calls)', async () => {
  const log: string[] = [];
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const make = (name: string, offMs: number) =>
    createConsentActions({
      setCollectionEnabled: async (enabled) => {
        log.push(`${name} collection ${enabled ? 'on' : 'off'} start`);
        await sleep(enabled ? 1 : offMs);
        log.push(`${name} collection ${enabled ? 'on' : 'off'} done`);
      },
      persist: async (consent) => {
        log.push(`${name} persist ${consent}`);
      },
      track: () => {},
      envelopeCountBucket: () => '0',
    });
  const settingsTab = make('A', 30);
  const remounted = make('B', 30);
  const first = settingsTab.decline();
  const second = remounted.accept('settings');
  await Promise.all([first, second]);
  assert.deepEqual(log, [
    'A collection off start',
    'A collection off done',
    'A persist declined',
    'B collection on start',
    'B collection on done',
    'B persist accepted',
  ]);
});

test('F9-1: a repeat of the same choice after the first finished runs again (no stale dedupe)', async () => {
  const { actions, log } = setup();
  await actions.decline();
  await actions.decline();
  assert.deepEqual(log, ['collection off', 'persist declined', 'collection off', 'persist declined']);
});
