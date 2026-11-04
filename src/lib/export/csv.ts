// Transactions → CSV (Pro export). Pure module.
// RFC 4180 (CRLF line breaks, fields with , " CR LF quoted, quotes doubled), a UTF-8 BOM so
// Excel opens it as UTF-8, and CSV formula-injection protection: a cell starting with = + - @
// (or tab / CR) gets a leading apostrophe.
import { currencyFractionDigits } from '../money/index.ts';
import type { Envelope, Transaction } from '../data/types.ts';

export const CSV_BOM = '﻿';
export const CSV_MIME_TYPE = 'text/csv';
export const CSV_UTI = 'public.comma-separated-values-text';

export type CsvLabels = {
  date: string;
  type: string;
  amount: string;
  currency: string;
  envelope: string;
  payee: string;
  note: string;
  expense: string;
  income: string;
};

/** English column names and type labels (a data file: kept stable across UI languages in v1.0). */
export const DEFAULT_CSV_LABELS: CsvLabels = {
  date: 'Date',
  type: 'Type',
  amount: 'Amount',
  currency: 'Currency',
  envelope: 'Envelope',
  payee: 'Payee',
  note: 'Note',
  expense: 'Expense',
  income: 'Income',
};

const FORMULA_START = /^[=+\-@\t\r]/;

/** One CSV cell: formula-injection guard, then RFC 4180 quoting. */
export function csvCell(value: string): string {
  const safe = FORMULA_START.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** Minor units → plain decimal string with the currency's digits ("1234.50", "-0.05", "1200" for JPY). */
export function minorToDecimal(minor: number, currency: string): string {
  const digits = currencyFractionDigits(currency);
  const sign = minor < 0 ? '-' : '';
  const abs = String(Math.abs(Math.trunc(minor)));
  if (digits === 0) return sign + abs;
  const padded = abs.padStart(digits + 1, '0');
  return `${sign}${padded.slice(0, -digits)}.${padded.slice(-digits)}`;
}

/** Newest date first; same date → newest created first. */
function compareTransactions(a: Transaction, b: Transaction): number {
  if (a.date !== b.date) return a.date < b.date ? 1 : -1;
  return b.createdAt - a.createdAt;
}

/** The whole file (BOM + header + one row per transaction). */
export function buildTransactionsCsv(
  transactions: readonly Transaction[],
  envelopes: readonly Envelope[],
  currency: string,
  labels: CsvLabels = DEFAULT_CSV_LABELS,
): string {
  const envelopeNames = new Map(envelopes.map((e) => [e.id, e.name]));
  const header = [labels.date, labels.type, labels.amount, labels.currency, labels.envelope, labels.payee, labels.note];
  const lines = [header.map(csvCell).join(',')];
  for (const tx of [...transactions].sort(compareTransactions)) {
    const row = [
      tx.date,
      tx.kind === 'expense' ? labels.expense : labels.income,
      minorToDecimal(tx.amountMinor, currency),
      currency,
      tx.envelopeId === null ? '' : (envelopeNames.get(tx.envelopeId) ?? ''),
      tx.payee ?? '',
      tx.note ?? '',
    ];
    lines.push(row.map(csvCell).join(','));
  }
  return CSV_BOM + lines.join('\r\n') + '\r\n';
}

/** `kuvert-transactions-YYYY-MM-DD.csv` for a local date. */
export function csvFileName(today: string): string {
  return `kuvert-transactions-${today}.csv`;
}
