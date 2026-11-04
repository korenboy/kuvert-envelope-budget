/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { manualClock } from '../../time/clock.ts';
import { runBackendContract } from '../backend-contract.ts';
import { createMemoryData, systemClock } from './index.ts';

runBackendContract('memory', async ({ clock, newId }) => createMemoryData({ clock, newId }));

test('memory: latency delays every call', async () => {
  const backend = createMemoryData({ clock: manualClock('2026-11-04'), latencyMs: 30 });
  const start = Date.now();
  await backend.envelopes.list();
  assert.ok(Date.now() - start >= 25);
});

test('memory: seed option and dev flag', async () => {
  const seeded = createMemoryData({ clock: manualClock('2026-11-04'), seed: 'demo', dev: false });
  assert.equal(seeded.dev, null);
  assert.equal((await seeded.envelopes.list()).length, 8);
  assert.equal((await seeded.settings.get()).onboardingCompleted, true);
  assert.equal(seeded.kind, 'memory');
});

test('memory: default ids are 26-char base32', async () => {
  const backend = createMemoryData({ clock: manualClock('2026-11-04') });
  const e = await backend.envelopes.create({ name: 'A', emoji: '🅰️' });
  assert.match(e.id, /^[a-z2-7]{26}$/);
});

test('memory: systemClock is still exported here', () => {
  assert.equal(typeof systemClock().today(), 'string');
});

test('memory: returned objects are copies', async () => {
  const backend = createMemoryData({ clock: manualClock('2026-11-04') });
  const e = await backend.envelopes.create({ name: 'A', emoji: '🅰️' });
  e.name = 'mutated';
  assert.equal((await backend.envelopes.get(e.id))?.name, 'A');
});
