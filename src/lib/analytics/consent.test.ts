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
