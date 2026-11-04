/// <reference types="node" />
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { createMockAdapter, MOCK_PRODUCT, resetMockPurchases, setMockPurchaseBehavior } from './mock.ts';
import { PRODUCT_ID } from './types.ts';

beforeEach(() => resetMockPurchases());

const adapter = () => createMockAdapter({ delayMs: 0 });

test('product: the lifetime product with a store-formatted price', async () => {
  assert.deepEqual(await adapter().getProduct(), { status: 'ok', product: MOCK_PRODUCT });
  assert.equal(MOCK_PRODUCT.productId, PRODUCT_ID);
});

test('purchase success unlocks Pro for the rest of the run and notifies listeners', async () => {
  const a = adapter();
  const seen: boolean[] = [];
  a.subscribe((p) => seen.push(p));
  assert.deepEqual(await a.getProStatus(), { status: 'ok', isPro: false });
  assert.deepEqual(await a.purchase(), { status: 'success', product: MOCK_PRODUCT });
  assert.deepEqual(seen, [true]);
  assert.deepEqual(await adapter().getProStatus(), { status: 'ok', isPro: true });
});

test('simulated cancel / pending / failure / offerings failure', async () => {
  const a = adapter();
  setMockPurchaseBehavior({ purchase: 'cancel' });
  assert.deepEqual(await a.purchase(), { status: 'cancelled' });
  setMockPurchaseBehavior({ purchase: 'pending' });
  assert.deepEqual(await a.purchase(), { status: 'pending' });
  setMockPurchaseBehavior({ purchase: 'fail', failCode: 'store_problem' });
  const failed = await a.purchase();
  assert.equal(failed.status, 'failed');
  assert.equal(failed.status === 'failed' && failed.code, 'store_problem');
  setMockPurchaseBehavior({ offerings: 'fail', failCode: 'network' });
  const product = await a.getProduct();
  assert.equal(product.status === 'failed' && product.code, 'network');
  assert.deepEqual(await a.getProStatus(), { status: 'ok', isPro: false });
});

test('restore finds Pro only after a purchase in this run (auto)', async () => {
  const a = adapter();
  assert.deepEqual(await a.restore(), { status: 'nothing_to_restore' });
  await a.purchase();
  a.setMockPro?.(false);
  assert.deepEqual(await a.restore(), { status: 'restored' });
  assert.deepEqual(await a.getProStatus(), { status: 'ok', isPro: true });
});
