/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { DataError, type DataErrorCode } from './repositories.ts';
import type { Envelope, Transaction } from './types.ts';
import {
  assertExpenseEnvelope,
  mergeTransactionPatch,
  normalizeOptionalText,
  validateAmount,
  validateAssignmentInputs,
  validateEnvelopeName,
  validateMove,
  validateSetting,
  validateSignedAmount,
  validateTarget,
  validateTransactionFields,
} from './validation.ts';

function throwsCode(fn: () => unknown, code: DataErrorCode) {
  assert.throws(fn, (e: unknown) => e instanceof DataError && e.code === code);
}

const envelope = (archived = false): Envelope => ({
  id: 'e1',
  name: 'E',
  emoji: '✉️',
  sortOrder: 0,
  targetMinor: null,
  archivedAt: archived ? 1 : null,
  createdAt: 0,
  updatedAt: 0,
});

describe('names and text', () => {
  test('envelope name: trimmed, 1..40, spaces collapsed', () => {
    assert.equal(validateEnvelopeName('  Dining   Out '), 'Dining Out');
    assert.equal(validateEnvelopeName('🍕'.repeat(40)), '🍕'.repeat(40));
    throwsCode(() => validateEnvelopeName(''), 'invalid_input');
    throwsCode(() => validateEnvelopeName('   '), 'invalid_input');
    throwsCode(() => validateEnvelopeName('a'.repeat(41)), 'invalid_input');
    throwsCode(() => validateEnvelopeName(42), 'invalid_input');
  });

  test('optional text: null when empty, max length', () => {
    assert.equal(normalizeOptionalText('  ', 60, 'payee'), null);
    assert.equal(normalizeOptionalText(undefined, 60, 'payee'), null);
    assert.equal(normalizeOptionalText(' Shell ', 60, 'payee'), 'Shell');
    assert.equal(normalizeOptionalText('p'.repeat(60), 60, 'payee')?.length, 60);
    throwsCode(() => normalizeOptionalText('p'.repeat(61), 60, 'payee'), 'invalid_input');
  });
});

describe('amounts', () => {
  test('caps 1..999,999,999', () => {
    assert.equal(validateAmount(1), 1);
    assert.equal(validateAmount(999_999_999), 999_999_999);
    throwsCode(() => validateAmount(0), 'amount_out_of_range');
    throwsCode(() => validateAmount(-1), 'amount_out_of_range');
    throwsCode(() => validateAmount(1_000_000_000), 'amount_out_of_range');
    throwsCode(() => validateAmount(1.5), 'invalid_input');
    throwsCode(() => validateAmount('5'), 'invalid_input');
    throwsCode(() => validateAmount(Number.NaN), 'invalid_input');
    assert.equal(validateSignedAmount(-999_999_999), -999_999_999);
    throwsCode(() => validateSignedAmount(0), 'amount_out_of_range');
    assert.equal(validateTarget(null), null);
    assert.equal(validateTarget(undefined), null);
    throwsCode(() => validateTarget(0), 'amount_out_of_range');
  });
});

describe('transactions', () => {
  test('expense needs an envelope, income has none', () => {
    const base = { amountMinor: 100, date: '2026-11-04' };
    throwsCode(() => validateTransactionFields({ ...base, kind: 'expense', envelopeId: null }), 'invalid_input');
    throwsCode(() => validateTransactionFields({ ...base, kind: 'income', envelopeId: 'e1' }), 'invalid_input');
    throwsCode(() => validateTransactionFields({ ...base, kind: 'income', envelopeId: null, date: '2026-11-31' }), 'invalid_input');
    // @ts-expect-error invalid kind on purpose
    throwsCode(() => validateTransactionFields({ ...base, kind: 'refund', envelopeId: null }), 'invalid_input');
    assert.deepEqual(validateTransactionFields({ ...base, kind: 'income', envelopeId: null, payee: ' ', note: ' hi ' }), {
      kind: 'income',
      amountMinor: 100,
      envelopeId: null,
      payee: null,
      note: 'hi',
      date: '2026-11-04',
    });
  });

  test('expense envelope must exist and be active (unless unchanged on edit)', () => {
    throwsCode(() => assertExpenseEnvelope(null), 'invalid_input');
    throwsCode(() => assertExpenseEnvelope(envelope(true)), 'invalid_input');
    assertExpenseEnvelope(envelope(false));
    assertExpenseEnvelope(envelope(true), 'e1');
  });

  test('mergeTransactionPatch: switching to income clears the envelope', () => {
    const tx: Transaction = {
      id: 't',
      kind: 'expense',
      amountMinor: 5,
      envelopeId: 'e1',
      payee: 'P',
      note: null,
      date: '2026-11-04',
      importBatchId: null,
      importHash: null,
      createdAt: 0,
      updatedAt: 0,
    };
    assert.equal(mergeTransactionPatch(tx, { kind: 'income' }).envelopeId, null);
    assert.equal(mergeTransactionPatch(tx, { payee: null }).payee, null);
    assert.equal(mergeTransactionPatch(tx, { note: 'n' }).envelopeId, 'e1');
  });
});

describe('assignments and moves', () => {
  test('zero entries skipped, invalid month rejected', () => {
    assert.deepEqual(
      validateAssignmentInputs([
        { envelopeId: 'a', month: '2026-11', amountMinor: 0 },
        { envelopeId: 'a', month: '2026-11', amountMinor: -5 },
      ]),
      [{ envelopeId: 'a', month: '2026-11', amountMinor: -5 }],
    );
    throwsCode(() => validateAssignmentInputs([{ envelopeId: 'a', month: '2026-1', amountMinor: 5 }]), 'invalid_input');
  });

  test('move: same envelope, amount', () => {
    throwsCode(() => validateMove({ fromEnvelopeId: 'a', toEnvelopeId: 'a', month: '2026-11', amountMinor: 1 }), 'same_envelope');
    throwsCode(() => validateMove({ fromEnvelopeId: 'a', toEnvelopeId: 'b', month: '2026-11', amountMinor: 0 }), 'amount_out_of_range');
  });
});

test('settings values are type-checked', () => {
  assert.equal(validateSetting('currency', 'USD'), 'USD');
  assert.equal(validateSetting('currency', null), null);
  throwsCode(() => validateSetting('currency', 'usd'), 'invalid_input');
  // @ts-expect-error wrong type on purpose
  throwsCode(() => validateSetting('analyticsEnabled', 'yes'), 'invalid_input');
  throwsCode(() => validateSetting('lastReviewPromptAt', Number.NaN), 'invalid_input');
});
