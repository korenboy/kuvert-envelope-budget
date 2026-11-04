/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Envelope, Transaction } from '../data/types.ts';
import { buildTransactionsCsv, CSV_BOM, csvCell, csvFileName, minorToDecimal } from './csv.ts';

const env = (id: string, name: string): Envelope => ({
  id,
  name,
  emoji: '🛒',
  sortOrder: 0,
  targetMinor: null,
  archivedAt: null,
  createdAt: 0,
  updatedAt: 0,
});

const tx = (p: Partial<Transaction> & Pick<Transaction, 'id' | 'kind' | 'amountMinor' | 'date'>): Transaction => ({
  envelopeId: null,
  payee: null,
  note: null,
  importBatchId: null,
  importHash: null,
  createdAt: 0,
  updatedAt: 0,
  ...p,
});

test('minorToDecimal: plain decimals from minor units, per currency', () => {
  assert.equal(minorToDecimal(123456, 'USD'), '1234.56');
  assert.equal(minorToDecimal(5, 'USD'), '0.05');
  assert.equal(minorToDecimal(100, 'USD'), '1.00');
  assert.equal(minorToDecimal(0, 'USD'), '0.00');
  assert.equal(minorToDecimal(-250, 'EUR'), '-2.50');
  assert.equal(minorToDecimal(1200, 'JPY'), '1200');
  assert.equal(minorToDecimal(1234, 'KWD'), '1.234');
  assert.equal(minorToDecimal(999_999_999, 'USD'), '9999999.99');
});

test('csvCell: RFC 4180 quoting', () => {
  assert.equal(csvCell('plain'), 'plain');
  assert.equal(csvCell(''), '');
  assert.equal(csvCell('a,b'), '"a,b"');
  assert.equal(csvCell('say "hi"'), '"say ""hi"""');
  assert.equal(csvCell('line1\nline2'), '"line1\nline2"');
  assert.equal(csvCell('cr\rhere'), '"cr\rhere"');
});

test('csvCell: formula injection is neutralised', () => {
  assert.equal(csvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(csvCell('+1'), "'+1");
  assert.equal(csvCell('-cmd'), "'-cmd");
  assert.equal(csvCell('@foo'), "'@foo");
  assert.equal(csvCell('\tx'), "'\tx");
  assert.equal(csvCell('=HYPERLINK("x","y")'), `"'=HYPERLINK(""x"",""y"")"`);
  assert.equal(csvCell('a=b'), 'a=b');
});

test('buildTransactionsCsv: BOM, header, rows newest first, CRLF', () => {
  const envelopes = [env('e1', 'Groceries'), env('e2', 'Fun, games')];
  const transactions = [
    tx({ id: 't1', kind: 'expense', amountMinor: 4599, date: '2026-10-01', envelopeId: 'e1', payee: 'Trader Joe’s', createdAt: 1 }),
    tx({ id: 't2', kind: 'income', amountMinor: 250000, date: '2026-10-15', note: 'Paycheck', createdAt: 2 }),
    tx({ id: 't3', kind: 'expense', amountMinor: 1000, date: '2026-10-15', envelopeId: 'e2', note: '=1+1', createdAt: 3 }),
    tx({ id: 't4', kind: 'expense', amountMinor: 1, date: '2026-09-30', envelopeId: 'gone' }),
  ];
  const csv = buildTransactionsCsv(transactions, envelopes, 'USD');
  assert.ok(csv.startsWith(CSV_BOM));
  assert.ok(csv.endsWith('\r\n'));
  const lines = csv.slice(1).split('\r\n');
  assert.deepEqual(lines, [
    'Date,Type,Amount,Currency,Envelope,Payee,Note',
    "2026-10-15,Expense,10.00,USD,\"Fun, games\",,'=1+1",
    '2026-10-15,Income,2500.00,USD,,,Paycheck',
    '2026-10-01,Expense,45.99,USD,Groceries,Trader Joe’s,',
    '2026-09-30,Expense,0.01,USD,,,',
    '',
  ]);
});

test('buildTransactionsCsv: no transactions → header only; input not mutated', () => {
  const transactions = [
    tx({ id: 'a', kind: 'income', amountMinor: 1, date: '2026-01-01' }),
    tx({ id: 'b', kind: 'income', amountMinor: 1, date: '2026-02-01' }),
  ];
  assert.equal(buildTransactionsCsv([], [], 'EUR'), `${CSV_BOM}Date,Type,Amount,Currency,Envelope,Payee,Note\r\n`);
  buildTransactionsCsv(transactions, [], 'EUR');
  assert.deepEqual(
    transactions.map((t) => t.id),
    ['a', 'b'],
  );
});

test('csvFileName', () => {
  assert.equal(csvFileName('2026-11-04'), 'kuvert-transactions-2026-11-04.csv');
});
