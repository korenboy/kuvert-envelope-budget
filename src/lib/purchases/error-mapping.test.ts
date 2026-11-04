/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { mapPurchasesError, STORE_ERROR_CODE_MAP } from './error-mapping.ts';

const rcError = (code: string, userCancelled: boolean | null = null) => ({
  code,
  message: 'x',
  readableErrorCode: 'X',
  userInfo: { readableErrorCode: 'X' },
  underlyingErrorMessage: '',
  userCancelled,
});

test('userCancelled or PURCHASE_CANCELLED_ERROR → cancelled', () => {
  assert.deepEqual(mapPurchasesError(rcError('1')), { kind: 'cancelled' });
  assert.deepEqual(mapPurchasesError(rcError('2', true)), { kind: 'cancelled' });
});

test('PAYMENT_PENDING_ERROR → pending', () => {
  assert.deepEqual(mapPurchasesError(rcError('20')), { kind: 'pending' });
});

test('store codes map to typed purchase error codes', () => {
  const cases: [string, string][] = [
    ['10', 'network'],
    ['35', 'network'],
    ['32', 'network'],
    ['2', 'store_problem'],
    ['16', 'store_problem'],
    ['3', 'not_allowed'],
    ['5', 'product_unavailable'],
    ['6', 'already_owned'],
    ['7', 'already_owned'],
    ['8', 'invalid_receipt'],
    ['11', 'configuration'],
    ['23', 'configuration'],
    ['0', 'unknown'],
  ];
  for (const [store, code] of cases) {
    assert.deepEqual(mapPurchasesError(rcError(store)), { kind: 'failed', code, storeCode: store }, store);
  }
});

test('unknown codes, numbers and non-errors', () => {
  assert.deepEqual(mapPurchasesError(rcError('999')), { kind: 'failed', code: 'unknown', storeCode: '999' });
  assert.deepEqual(mapPurchasesError({ code: 10 }), { kind: 'failed', code: 'network', storeCode: '10' });
  assert.deepEqual(mapPurchasesError(new Error('boom')), { kind: 'failed', code: 'unknown', storeCode: null });
  assert.deepEqual(mapPurchasesError(null), { kind: 'failed', code: 'unknown', storeCode: null });
  assert.deepEqual(mapPurchasesError('x'), { kind: 'failed', code: 'unknown', storeCode: null });
});

test('the SDK used before configure → configuration', () => {
  const e = new Error('There is no singleton instance. Make sure you configure Purchases first.');
  assert.deepEqual(mapPurchasesError(e), { kind: 'failed', code: 'configuration', storeCode: null });
});

test('every mapped store code is a numeric string', () => {
  for (const key of Object.keys(STORE_ERROR_CODE_MAP)) assert.match(key, /^\d+$/);
});
