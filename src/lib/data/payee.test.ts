/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { normalizePayee } from './payee.ts';

test('normalizePayee: lowercase, trim, collapse spaces', () => {
  assert.equal(normalizePayee('  Whole   Foods  Market '), 'whole foods market');
  assert.equal(normalizePayee('STARBUCKS'), 'starbucks');
  assert.equal(normalizePayee('Shell\t\nStation'), 'shell station');
});

test('normalizePayee: diacritics, apostrophes, bidi marks', () => {
  assert.equal(normalizePayee('Café Müller'), 'cafe muller');
  assert.equal(normalizePayee('Trader Joe’s'), 'trader joes');
  assert.equal(normalizePayee("Trader Joe's"), 'trader joes');
  assert.equal(normalizePayee('‎Amazon‏'), 'amazon');
});

test('normalizePayee: empty and idempotent', () => {
  assert.equal(normalizePayee(''), '');
  assert.equal(normalizePayee('   '), '');
  for (const s of ['Café  Müller', ' A&W ', 'H-E-B', '7-Eleven #123']) {
    assert.equal(normalizePayee(normalizePayee(s)), normalizePayee(s));
  }
  assert.equal(normalizePayee('7-Eleven #123'), '7-eleven #123');
});
