/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createUnavailableAdapter } from './unavailable.ts';

test('unavailable adapter never grants Pro and fails every store call with configuration', async () => {
  const a = createUnavailableAdapter();
  assert.equal(a.kind, 'unavailable');
  await a.init();
  assert.deepEqual(await a.getProStatus(), { status: 'ok', isPro: false });
  for (const r of [await a.getProduct(), await a.purchase(), await a.restore()]) {
    assert.equal(r.status, 'failed');
    assert.equal(r.status === 'failed' && r.code, 'configuration');
  }
});
