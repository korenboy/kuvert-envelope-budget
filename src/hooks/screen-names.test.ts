/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { screenNameForPath } from './screen-names.ts';

describe('screenNameForPath', () => {
  test('tabs', () => {
    assert.equal(screenNameForPath('/'), 'envelopes');
    assert.equal(screenNameForPath('/transactions'), 'transactions');
    assert.equal(screenNameForPath('/settings/'), 'settings');
  });

  test('onboarding steps', () => {
    assert.equal(screenNameForPath('/onboarding'), 'onboarding_welcome');
    assert.equal(screenNameForPath('/onboarding/starting-amount'), 'onboarding_starting_amount');
    assert.equal(screenNameForPath('/onboarding/done'), 'onboarding_done');
  });

  test('sheets count as screens', () => {
    assert.equal(screenNameForPath('/transaction'), 'add_transaction_sheet');
    assert.equal(screenNameForPath('/transaction', { id: 'abc' }), 'edit_transaction_sheet');
    assert.equal(screenNameForPath('/assign'), 'assign_sheet');
    assert.equal(screenNameForPath('/move-money'), 'move_money_sheet');
    assert.equal(screenNameForPath('/assign', { mode: 'move' }), 'move_money_sheet');
    assert.equal(screenNameForPath('/move-money', { mode: 'assign' }), 'assign_sheet');
    assert.equal(screenNameForPath('/envelope-archive'), 'archive_envelope_sheet');
  });

  test('envelope detail and unknown routes', () => {
    assert.equal(screenNameForPath('/envelope/abc123'), 'envelope_detail');
    assert.equal(screenNameForPath('/envelope/abc/extra'), null);
    assert.equal(screenNameForPath('/nope'), null);
  });
});
