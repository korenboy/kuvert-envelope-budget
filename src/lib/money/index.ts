// Money parsing/formatting. Pure module. Amounts are integer minor units; formatting goes
// through Intl.NumberFormat, parsing (adapted from CoupleLess parseShekelInput) uses integer
// math only and never guesses thousands separators.
import type { CurrencyCode, MinorUnits } from '../data/types.ts';
import { MAX_AMOUNT_MINOR, MIN_AMOUNT_MINOR } from '../data/types.ts';

export type MoneyParseError = 'empty' | 'invalid' | 'too_many_decimals' | 'out_of_range';
export type MoneyParseResult = { ok: true; minor: MinorUnits } | { ok: false; error: MoneyParseError };

// Invisible direction marks that formatted or copied amounts can contain.
const BIDI_CONTROLS = /[؜‎‏‪-‮⁦-⁩]/g;
// Every kind of space (incl. no-break and narrow no-break spaces used by Intl).
const SPACES = /[\s   ]+/g;
// Either side of the separator may be empty ("12.", ".5"), but not both (checked below).
const AMOUNT = /^([0-9]*)(?:[.,]([0-9]*))?$/;

/**
 * Arabic-Indic (U+0660-0669) and Extended Arabic-Indic / Persian (U+06F0-06F9) digits to 0-9, the Arabic decimal separator
 * (U+066B) to ".", and the Arabic thousands separator (U+066C) removed. People with an Arabic or Persian keyboard type
 * and paste these; the parser below works on ASCII only.
 */
export function normalizeAmountText(text: string): string {
  let out = '';
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    if (code >= 0x0660 && code <= 0x0669) out += String(code - 0x0660);
    else if (code >= 0x06f0 && code <= 0x06f9) out += String(code - 0x06f0);
    else if (code === 0x066b) out += '.';
    else if (code === 0x066c) continue;
    else out += ch;
  }
  return out;
}

const digitsCache = new Map<string, number>();

/** Minor-unit digits of a currency (USD 2, JPY 0, KWD 3) from Intl resolvedOptions. Unknown codes → 2. */
export function currencyFractionDigits(currency: CurrencyCode): number {
  const cached = digitsCache.get(currency);
  if (cached !== undefined) return cached;
  let digits = 2;
  try {
    digits = new Intl.NumberFormat('en-US', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    digits = 2;
  }
  digitsCache.set(currency, digits);
  return digits;
}

function pow10(digits: number): number {
  return 10 ** digits;
}

/** "$1,234.56" — minor units → localized currency string (negative amounts get the locale's minus). */
export function formatMoney(
  minor: MinorUnits,
  currency: CurrencyCode,
  locale?: string,
  options: { signed?: boolean } = {},
): string {
  const digits = currencyFractionDigits(currency);
  try {
    const text = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(minor / pow10(digits));
    return options.signed === true && minor > 0 ? addPlusSign(text, locale) : text;
  } catch {
    // Unknown currency code: plain number + code.
    return `${options.signed === true && minor > 0 ? '+' : ''}${formatMoneyInput(minor, currency)} ${currency}`;
  }
}

const RTL_LANGUAGES = new Set(['ar', 'he', 'fa', 'ur']);
const NUMBER_RUN = /[0-9\u0660-\u0669\u06F0-\u06F9]([0-9\u0660-\u0669\u06F0-\u06F9.,\u066B\u066C\u00A0\u202F ]*[0-9\u0660-\u0669\u06F0-\u06F9])?/;

/**
 * Puts "+" before the digits of an already formatted amount. In right-to-left text a bare "+" drifts to the right of the
 * digits, so there the sign and the digits go together into a left-to-right isolate (U+2066 ... U+2069); the currency symbol
 * stays outside, where the locale put it. (Hermes has no Intl signDisplay/formatToParts, hence the string work.)
 */
function addPlusSign(text: string, locale: string | undefined): string {
  const language = (locale ?? '').split('-')[0].toLowerCase();
  if (!RTL_LANGUAGES.has(language)) return `+${text}`;
  const found = NUMBER_RUN.exec(text);
  if (found === null) return `+${text}`;
  return `${text.slice(0, found.index)}\u2066+${found[0]}\u2069${text.slice(found.index + found[0].length)}`;
}

/**
 * Amount as plain digits for an input field ("1234.56", "1234,56", JPY "1234"): no symbol, no
 * grouping, integer math only. Negative amounts get a leading "-".
 */
export function formatMoneyInput(minor: MinorUnits, currency: CurrencyCode, decimalSeparator: string = '.'): string {
  const digits = currencyFractionDigits(currency);
  const sign = minor < 0 ? '-' : '';
  const abs = Math.abs(Math.trunc(minor));
  const scale = pow10(digits);
  const whole = Math.floor(abs / scale);
  if (digits === 0) return `${sign}${whole}`;
  const fraction = String(abs - whole * scale).padStart(digits, '0');
  return `${sign}${whole}${decimalSeparator}${fraction}`;
}

/**
 * Narrow symbols of the offered currencies, for engines whose Intl gives only the ISO code
 * (Hermes on iOS has no currency part in formatToParts). Codes are kept where the symbol is
 * ambiguous or right-to-left.
 */
const KNOWN_SYMBOLS: Readonly<Record<string, string>> = {
  USD: '$', EUR: '€', GBP: '£', CAD: '$', AUD: '$', NZD: '$', CHF: 'CHF', SEK: 'kr', NOK: 'kr',
  DKK: 'kr', PLN: 'zł', CZK: 'Kč', HUF: 'Ft', RON: 'lei', ILS: '₪', JPY: '¥', CNY: '¥', HKD: '$',
  SGD: '$', KRW: '₩', INR: '₹', MXN: '$', BRL: 'R$', ZAR: 'R', TRY: '₺', AED: 'AED', SAR: 'SAR',
  TWD: '$', PHP: '₱', KHR: '៛', THB: '฿', MYR: 'RM', IDR: 'Rp', NGN: '₦', KES: 'KSh', COP: '$', CLP: '$', ARS: '$',
};

/** The currency symbol for display next to an amount field ("$", "€", "¥"). */
export function currencySymbol(currency: CurrencyCode, locale?: string): string {
  const fallback = KNOWN_SYMBOLS[currency.toUpperCase()] ?? currency;
  try {
    const part = new Intl.NumberFormat(locale, { style: 'currency', currency })
      .formatToParts(0)
      .find((p) => p.type === 'currency');
    // Some engines answer with the ISO code itself: prefer the known symbol then.
    if (part === undefined || part.value.toUpperCase() === currency.toUpperCase()) return fallback;
    return part.value;
  } catch {
    return fallback;
  }
}

const ANY_DIGIT = '[0-9\\u0660-\\u0669\\u06F0-\\u06F9]';
const DECIMAL_IN_TEXT = new RegExp(`${ANY_DIGIT}([^0-9\\u0660-\\u0669\\u06F0-\\u06F9])${ANY_DIGIT}`);

/**
 * The locale's decimal separator ("." in en-US, "," in de-DE and fr-CA, "\u066B" with Arabic-Indic digits).
 * Read from a formatted number, not from formatToParts, which Hermes does not have.
 */
export function decimalSeparator(locale?: string): string {
  try {
    return DECIMAL_IN_TEXT.exec(new Intl.NumberFormat(locale).format(1.5))?.[1] ?? '.';
  } catch {
    return '.';
  }
}

/** Whether the currency symbol comes before the digits in this locale ("$1" yes, "1 $" no). Reads formatted text, see above. */
export function currencySymbolFirst(currency: CurrencyCode, locale?: string): boolean {
  try {
    const text = new Intl.NumberFormat(locale, { style: 'currency', currency }).format(1).replace(BIDI_CONTROLS, '').trim();
    return text.search(new RegExp(ANY_DIGIT)) > 0;
  } catch {
    return true;
  }
}

function narrowSymbol(currency: CurrencyCode): string | null {
  try {
    const part = new Intl.NumberFormat('en-US', { style: 'currency', currency, currencyDisplay: 'narrowSymbol' })
      .formatToParts(0)
      .find((p) => p.type === 'currency');
    return part?.value ?? null;
  } catch {
    return null;
  }
}

const SYMBOL_LOCALES = ['en-US', 'en-CA', 'en-GB', 'de-DE', 'fr-FR'];
const symbolsCache = new Map<string, string[]>();

/** Symbols the user may type or paste for a currency, longest first ("US$" before "$"). */
function symbolsFor(currency: CurrencyCode): string[] {
  const cached = symbolsCache.get(currency);
  if (cached !== undefined) return cached;
  const set = new Set<string>([currency.toUpperCase(), currency.toLowerCase()]);
  const candidates = [...SYMBOL_LOCALES.map((l) => currencySymbol(currency, l)), currencySymbol(currency), narrowSymbol(currency)];
  for (const s of candidates) {
    if (s) set.add(s.replace(SPACES, ''));
  }
  set.delete('');
  const list = [...set].sort((a, b) => b.length - a.length);
  symbolsCache.set(currency, list);
  return list;
}

function stripSymbol(value: string, currency: CurrencyCode): string {
  for (const symbol of symbolsFor(currency)) {
    if (value.startsWith(symbol)) return value.slice(symbol.length);
    if (value.endsWith(symbol)) return value.slice(0, -symbol.length);
  }
  return value;
}

/**
 * User text → minor units, without floats.
 *
 * Accepts digits with an optional "." or "," decimal separator and at most the currency's
 * minor digits ("12.", "12," and ".5" are fine), one currency symbol or code before or after
 * the number, whitespace and invisible direction marks. Thousands separators are never
 * guessed: "1,000" in USD is 'too_many_decimals', "1,000.50" is 'invalid'. Zero, negatives
 * and amounts outside 1..999,999,999 minor units are rejected.
 */
export function parseMoneyInput(text: string, currency: CurrencyCode): MoneyParseResult {
  let value = normalizeAmountText(text).replace(BIDI_CONTROLS, '').trim();
  if (value === '') return { ok: false, error: 'empty' };
  value = stripSymbol(value, currency).trim();
  if (value === '') return { ok: false, error: 'empty' };

  if ((value.match(/[.,]/g) ?? []).length > 1) return { ok: false, error: 'invalid' };
  const match = AMOUNT.exec(value);
  if (match === null) return { ok: false, error: 'invalid' };
  const whole = match[1];
  const fraction = match[2] ?? '';
  if (whole === '' && fraction === '') return { ok: false, error: 'invalid' };

  const digits = currencyFractionDigits(currency);
  if (fraction.length > digits) return { ok: false, error: 'too_many_decimals' };

  const significant = whole.replace(/^0+/, '');
  const maxWholeDigits = String(Math.floor(MAX_AMOUNT_MINOR / pow10(digits))).length;
  if (significant.length > maxWholeDigits) return { ok: false, error: 'out_of_range' };
  const minor = Number(significant || '0') * pow10(digits) + Number(fraction.padEnd(digits, '0') || '0');
  if (minor < MIN_AMOUNT_MINOR || minor > MAX_AMOUNT_MINOR) return { ok: false, error: 'out_of_range' };
  return { ok: true, minor };
}

/** Major units of an amount (for analytics buckets): truncated toward zero. */
export function toMajorUnits(minor: MinorUnits, currency: CurrencyCode): number {
  return Math.trunc(minor / pow10(currencyFractionDigits(currency)));
}
