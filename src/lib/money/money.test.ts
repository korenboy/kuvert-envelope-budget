/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
  currencyFractionDigits,
  currencySymbol,
  currencySymbolFirst,
  decimalSeparator,
  formatMoney,
  formatMoneyInput,
  normalizeAmountText,
  parseMoneyInput,
  toMajorUnits,
} from './index.ts';

// Intl output uses no-break spaces in some locales; compare with plain spaces.
const plain = (s: string) => s.replace(/[  ]/g, ' ');

describe('currencyFractionDigits', () => {
  test('USD 2, EUR 2, JPY 0, KWD 3, unknown 2', () => {
    assert.equal(currencyFractionDigits('USD'), 2);
    assert.equal(currencyFractionDigits('EUR'), 2);
    assert.equal(currencyFractionDigits('JPY'), 0);
    assert.equal(currencyFractionDigits('KWD'), 3);
    assert.equal(currencyFractionDigits('not a code'), 2);
  });
});

describe('formatMoney', () => {
  test('USD en-US', () => {
    assert.equal(formatMoney(123456, 'USD', 'en-US'), '$1,234.56');
    assert.equal(formatMoney(5, 'USD', 'en-US'), '$0.05');
    assert.equal(formatMoney(0, 'USD', 'en-US'), '$0.00');
    assert.equal(formatMoney(-2500, 'USD', 'en-US'), '-$25.00');
  });
  test('EUR de-DE', () => {
    assert.equal(plain(formatMoney(123456, 'EUR', 'de-DE')), '1.234,56 €');
  });
  test('JPY has no minor digits, KWD three', () => {
    assert.equal(formatMoney(1234, 'JPY', 'en-US'), '¥1,234');
    assert.equal(plain(formatMoney(1234567, 'KWD', 'en-US')), 'KWD 1,234.567');
  });
  test('large amounts do not drift', () => {
    assert.equal(formatMoney(999_999_999, 'USD', 'en-US'), '$9,999,999.99');
    assert.equal(formatMoney(999_999_999 * 1000, 'USD', 'en-US'), '$9,999,999,990.00');
    assert.equal(formatMoney(999_999_999 * 1000 + 1, 'USD', 'en-US'), '$9,999,999,990.01');
  });
  test('unknown currency falls back to code', () => {
    assert.equal(formatMoney(150, 'XYZW', 'en-US'), '1.50 XYZW');
  });
});

describe('formatMoneyInput', () => {
  test('digits only, integer math', () => {
    assert.equal(formatMoneyInput(123456, 'USD'), '1234.56');
    assert.equal(formatMoneyInput(123456, 'EUR', ','), '1234,56');
    assert.equal(formatMoneyInput(5, 'USD'), '0.05');
    assert.equal(formatMoneyInput(1234, 'JPY'), '1234');
    assert.equal(formatMoneyInput(1234567, 'KWD'), '1234.567');
    assert.equal(formatMoneyInput(-250, 'USD'), '-2.50');
    assert.equal(formatMoneyInput(999_999_999, 'USD'), '9999999.99');
  });
  test('round-trips through parseMoneyInput', () => {
    for (const currency of ['USD', 'JPY', 'KWD']) {
      for (let minor = 1; minor <= 3000; minor += 7) {
        assert.deepEqual(parseMoneyInput(formatMoneyInput(minor, currency), currency), { ok: true, minor });
        assert.deepEqual(parseMoneyInput(formatMoneyInput(minor, currency, ','), currency), { ok: true, minor });
      }
    }
  });
});

describe('currencySymbol / decimalSeparator', () => {
  test('symbols', () => {
    assert.equal(currencySymbol('USD', 'en-US'), '$');
    assert.equal(currencySymbol('EUR', 'de-DE'), '€');
    assert.equal(currencySymbol('JPY', 'en-US'), '¥');
    assert.equal(currencySymbol('NOPE!', 'en-US'), 'NOPE!');
  });
  test('decimal separators', () => {
    assert.equal(decimalSeparator('en-US'), '.');
    assert.equal(decimalSeparator('de-DE'), ',');
    assert.equal(decimalSeparator('fr-CA'), ',');
    assert.equal(decimalSeparator('zh-Hant-TW'), '.');
    assert.equal(decimalSeparator('ar-AE'), '.');
    assert.equal(decimalSeparator('ar-EG'), '\u066B');
  });
  test('symbol side', () => {
    assert.equal(currencySymbolFirst('USD', 'en-US'), true);
    assert.equal(currencySymbolFirst('TWD', 'zh-Hant-TW'), true);
    assert.equal(currencySymbolFirst('CNY', 'zh-Hans-CN'), true);
    assert.equal(currencySymbolFirst('CAD', 'fr-CA'), false);
    assert.equal(currencySymbolFirst('EUR', 'de-DE'), false);
  });
  test('work without formatToParts (Hermes on iOS does not have it)', () => {
    const original = Intl.NumberFormat.prototype.formatToParts;
    // @ts-expect-error simulate the engine
    Intl.NumberFormat.prototype.formatToParts = undefined;
    try {
      assert.equal(decimalSeparator('fr-CA'), ',');
      assert.equal(currencySymbolFirst('CAD', 'fr-CA'), false);
      assert.equal(currencySymbolFirst('USD', 'en-US'), true);
      assert.equal(currencySymbol('TWD', 'zh-Hant-TW'), '$');
    } finally {
      Intl.NumberFormat.prototype.formatToParts = original;
    }
  });
});

describe('parseMoneyInput: accepted', () => {
  const cases: [string, string, number][] = [
    ['12', 'USD', 1200],
    ['12.5', 'USD', 1250],
    ['12,50', 'USD', 1250],
    ['12,5', 'EUR', 1250],
    ['0.01', 'USD', 1],
    ['.5', 'USD', 50],
    [',05', 'EUR', 5],
    ['12.', 'USD', 1200],
    ['007', 'USD', 700],
    ['$12.50', 'USD', 1250],
    ['$ 12.50', 'USD', 1250],
    ['12.50 $', 'USD', 1250],
    ['US$12', 'USD', 1200],
    ['USD 12', 'USD', 1200],
    ['12 usd', 'USD', 1200],
    ['12,50 €', 'EUR', 1250],
    ['€12', 'EUR', 1200],
    ['12,50 €', 'EUR', 1250],
    ['‏12.50‎', 'USD', 1250],
    ['  12.50  ', 'USD', 1250],
    ['¥1234', 'JPY', 1234],
    ['1234', 'JPY', 1234],
    ['1234.', 'JPY', 1234],
    ['1.234', 'KWD', 1234],
    ['1,5', 'KWD', 1500],
    ['KWD 2', 'KWD', 2000],
    ['9999999.99', 'USD', 999_999_999],
    ['999999999', 'JPY', 999_999_999],
    ['999999.999', 'KWD', 999_999_999],
  ];
  for (const [text, currency, minor] of cases) {
    test(`${JSON.stringify(text)} ${currency} -> ${minor}`, () => {
      assert.deepEqual(parseMoneyInput(text, currency), { ok: true, minor });
    });
  }
});

describe('parseMoneyInput: rejected', () => {
  const cases: [string, string, string][] = [
    ['', 'USD', 'empty'],
    ['   ', 'USD', 'empty'],
    ['$', 'USD', 'empty'],
    ['‏', 'USD', 'empty'],
    ['-12', 'USD', 'invalid'],
    ['$-12', 'USD', 'invalid'],
    ['−12', 'USD', 'invalid'],
    ['+12', 'USD', 'invalid'],
    ['abc', 'USD', 'invalid'],
    ['12a', 'USD', 'invalid'],
    ['1 000', 'USD', 'invalid'],
    ['1,000.50', 'USD', 'invalid'],
    ['1.2.3', 'USD', 'invalid'],
    ['12e3', 'USD', 'invalid'],
    ['0x10', 'USD', 'invalid'],
    ['Infinity', 'USD', 'invalid'],
    ['NaN', 'USD', 'invalid'],
    ['.', 'USD', 'invalid'],
    [',', 'EUR', 'invalid'],
    ['$12$', 'USD', 'invalid'],
    ['€12', 'USD', 'invalid'],
    ['١٢x', 'USD', 'invalid'], // Arabic-Indic digits are accepted now (see below); other junk is not
    ['12.505', 'USD', 'too_many_decimals'],
    ['1,000', 'USD', 'too_many_decimals'],
    ['12.5', 'JPY', 'too_many_decimals'],
    ['1,000', 'JPY', 'too_many_decimals'],
    ['1.2345', 'KWD', 'too_many_decimals'],
    ['0', 'USD', 'out_of_range'],
    ['0.00', 'USD', 'out_of_range'],
    ['0', 'JPY', 'out_of_range'],
    ['10000000', 'USD', 'out_of_range'],
    ['10000000.00', 'USD', 'out_of_range'],
    ['1000000000', 'JPY', 'out_of_range'],
    ['1000000', 'KWD', 'out_of_range'],
    ['99999999999999999999999', 'USD', 'out_of_range'],
  ];
  for (const [text, currency, error] of cases) {
    test(`${JSON.stringify(text)} ${currency} -> ${error}`, () => {
      assert.deepEqual(parseMoneyInput(text, currency), { ok: false, error });
    });
  }

  test('leading zeros do not count against the cap', () => {
    assert.deepEqual(parseMoneyInput('0000000000012', 'USD'), { ok: true, minor: 1200 });
  });
});

describe('toMajorUnits', () => {
  test('truncates toward zero by currency digits', () => {
    assert.equal(toMajorUnits(1299, 'USD'), 12);
    assert.equal(toMajorUnits(1299, 'JPY'), 1299);
    assert.equal(toMajorUnits(1299, 'KWD'), 1);
    assert.equal(toMajorUnits(-1299, 'USD'), -12);
  });
});

describe('formatMoney signed', () => {
  test('left-to-right locales get the plain Intl string', () => {
    assert.equal(formatMoney(1250, 'USD', 'en-US', { signed: true }), '+$12.50');
    assert.equal(formatMoney(-1250, 'USD', 'en-US', { signed: true }), '-$12.50');
    assert.equal(formatMoney(0, 'USD', 'en-US', { signed: true }), '$0.00');
  });
  test('Arabic keeps the plus sign inside a left-to-right isolate with the digits', () => {
    const text = formatMoney(500000, 'ILS', 'ar', { signed: true });
    assert.ok(text.includes('\u2066+5,000.00\u2069'), JSON.stringify(text));
    assert.ok(text.includes('₪'), 'the currency symbol stays outside the isolate');
  });
});

describe('Arabic and Persian digits in amount input', () => {
  test('normalizeAmountText converts digits and separators', () => {
    assert.equal(normalizeAmountText('١٢٣٫٤٥'), '123.45');
    assert.equal(normalizeAmountText('۱۲۳.۴۵'), '123.45');
    assert.equal(normalizeAmountText('١٬٢٣٤٫٥٠'), '1234.50');
    assert.equal(normalizeAmountText('12,5'), '12,5');
  });
  test('parseMoneyInput accepts them', () => {
    assert.deepEqual(parseMoneyInput('١٢٫٥٠', 'USD'), { ok: true, minor: 1250 });
    assert.deepEqual(parseMoneyInput('۱۲.۵', 'USD'), { ok: true, minor: 1250 });
    assert.deepEqual(parseMoneyInput('١٬٠٠٠٫٥٠', 'ILS'), { ok: true, minor: 100050 });
    assert.deepEqual(parseMoneyInput('١٢٫٥٠٠', 'USD'), { ok: false, error: 'too_many_decimals' });
  });
  test('mixed digits and a fr-style comma still work', () => {
    assert.deepEqual(parseMoneyInput('1٢,٥', 'EUR'), { ok: true, minor: 1250 });
  });
});
