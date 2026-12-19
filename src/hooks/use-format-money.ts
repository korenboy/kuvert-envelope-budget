// Owned by agent B. Money display/input helpers bound to the budget currency and device locale.
import { createContext, createElement, useContext, useMemo, type ReactNode } from 'react';

import type { MinorUnits } from '@/lib/data';
import { deviceLocaleTag } from '@/lib/i18n';
import { currencySymbol, formatMoney, formatMoneyInput, parseMoneyInput, toMajorUnits, type MoneyParseResult } from '@/lib/money';

import { useCurrency } from './use-settings';

export type MoneyFormatter = {
  currency: string;
  locale: string;
  /** "$1,234.56"; `signed` adds "+" to positive amounts. */
  format: (minor: MinorUnits, options?: { signed?: boolean }) => string;
  /** "$" / "€" for the amount field. */
  symbol: string;
  /** Whether the symbol goes before the number in this locale. */
  symbolFirst: boolean;
  /** The locale's decimal separator ("." or ","). */
  decimalSeparator: string;
  /** Minor units → plain input text ("12.50" / "12,50"). */
  toInput: (minor: MinorUnits) => string;
  parse: (text: string) => MoneyParseResult;
  /** Major units for analytics buckets. */
  major: (minor: MinorUnits) => number;
};

export function createMoneyFormatter(currency: string, locale: string): MoneyFormatter {
  let decimalSeparator = '.';
  let symbolFirst = true;
  try {
    decimalSeparator = new Intl.NumberFormat(locale).formatToParts(1.5).find((p) => p.type === 'decimal')?.value ?? '.';
    const parts = new Intl.NumberFormat(locale, { style: 'currency', currency }).formatToParts(1);
    symbolFirst = parts.findIndex((p) => p.type === 'currency') < parts.findIndex((p) => p.type === 'integer');
  } catch {
    // Unknown currency or locale: keep the defaults.
  }
  const safeFormat = (minor: MinorUnits, signed = false) => {
    try {
      return formatMoney(minor, currency, locale, { signed });
    } catch {
      return formatMoney(minor, currency, undefined, { signed });
    }
  };
  return {
    currency,
    locale,
    format: (minor, options) => safeFormat(minor, options?.signed === true),
    symbol: (() => {
      try {
        return currencySymbol(currency, locale);
      } catch {
        return currency;
      }
    })(),
    symbolFirst,
    decimalSeparator: decimalSeparator === ',' ? ',' : '.',
    toInput: (minor) => formatMoneyInput(minor, currency, decimalSeparator === ',' ? ',' : '.'),
    parse: (text) => parseMoneyInput(text, currency),
    major: (minor) => toMajorUnits(minor, currency),
  };
}

const CurrencyOverride = createContext<string | null>(null);

/** Formats money in `currency` below it instead of the saved budget currency (onboarding). */
export function MoneyCurrencyProvider({ currency, children }: { currency: string; children: ReactNode }) {
  return createElement(CurrencyOverride.Provider, { value: currency }, children);
}

/** Formatter for the budget currency (settings, or MoneyCurrencyProvider) in the device locale. */
export function useMoney(currencyOverride?: string): MoneyFormatter {
  const budgetCurrency = useCurrency();
  const contextCurrency = useContext(CurrencyOverride);
  const currency = currencyOverride ?? contextCurrency ?? budgetCurrency;
  return useMemo(() => createMoneyFormatter(currency, deviceLocaleTag()), [currency]);
}
