// Money parsing/formatting. STUB from P0.5 — agent A implements it with tests
// (formatMoney via Intl.NumberFormat; parseMoneyInput adapted from CoupleLess parseShekelInput).
import type { CurrencyCode, MinorUnits } from '../data/types.ts';

export type MoneyParseError = 'empty' | 'invalid' | 'too_many_decimals' | 'out_of_range';
export type MoneyParseResult = { ok: true; minor: MinorUnits } | { ok: false; error: MoneyParseError };

/** Minor-unit digits of a currency (USD 2, JPY 0, KWD 3) from Intl resolvedOptions. */
export function currencyFractionDigits(currency: CurrencyCode): number {
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    return 2;
  }
}

/** "$1,234.56" — minor units → localized currency string. */
export function formatMoney(minor: MinorUnits, currency: CurrencyCode, locale?: string): string {
  const digits = currencyFractionDigits(currency);
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(minor / 10 ** digits);
}

/** Amount as plain digits for an input field ("1234.56", no symbol, no grouping). */
export function formatMoneyInput(minor: MinorUnits, currency: CurrencyCode, decimalSeparator: string = '.'): string {
  const digits = currencyFractionDigits(currency);
  const s = (minor / 10 ** digits).toFixed(digits);
  return decimalSeparator === '.' ? s : s.replace('.', decimalSeparator);
}

/** The currency symbol for display next to an amount field ("$", "€"). */
export function currencySymbol(currency: CurrencyCode, locale?: string): string {
  const part = new Intl.NumberFormat(locale, { style: 'currency', currency })
    .formatToParts(0)
    .find((p) => p.type === 'currency');
  return part?.value ?? currency;
}

/** User text → minor units. Accepts '.' or ',' as decimal separator; integer math only. */
export function parseMoneyInput(text: string, currency: CurrencyCode): MoneyParseResult {
  const t = text.trim();
  if (t === '') return { ok: false, error: 'empty' };
  const digits = currencyFractionDigits(currency);
  const m = /^(\d+)(?:[.,](\d*))?$/.exec(t);
  if (!m) return { ok: false, error: 'invalid' };
  const frac = m[2] ?? '';
  if (frac.length > digits) return { ok: false, error: 'too_many_decimals' };
  const minor = Number(m[1]) * 10 ** digits + Number(frac.padEnd(digits, '0') || '0');
  if (minor < 1 || minor > 999_999_999) return { ok: false, error: 'out_of_range' };
  return { ok: true, minor };
}

/** Major units of an amount (for analytics buckets): floor(minor / 10^digits). */
export function toMajorUnits(minor: MinorUnits, currency: CurrencyCode): number {
  return Math.trunc(minor / 10 ** currencyFractionDigits(currency));
}
