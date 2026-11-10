// i18next setup. Import once (side effect) in the root layout: `import '@/lib/i18n'`.
// Use `useTranslation('<namespace>')` in components; keys are type-checked (i18next.d.ts).
import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import { DEFAULT_NS, NAMESPACES, resources } from './resources';

export const SUPPORTED_LANGUAGES = ['en'] as const;

/** Device language if supported, else English. */
export function deviceLanguage(): string {
  const code = getLocales()[0]?.languageCode ?? 'en';
  return (SUPPORTED_LANGUAGES as readonly string[]).includes(code) ? code : 'en';
}

/**
 * Locale tag for Intl formatting (months, dates, numbers): the device locale when its language is
 * an app language, otherwise English with the device region ('he-IL' → 'en-IL'), so formats
 * match the English UI instead of mixing in another language's month names or digits.
 */
export function deviceLocaleTag(): string {
  const locale = getLocales()[0];
  if (locale === undefined) return 'en-US';
  if ((SUPPORTED_LANGUAGES as readonly string[]).includes(locale.languageCode ?? '')) return locale.languageTag;
  return locale.regionCode ? `en-${locale.regionCode}` : 'en-US';
}

/** Currency of the device region (onboarding default), or null. */
export function deviceCurrency(): string | null {
  return getLocales()[0]?.currencyCode ?? null;
}

if (!i18n.isInitialized) {
  void i18n.use(initReactI18next).init({
    resources,
    lng: deviceLanguage(),
    fallbackLng: 'en',
    supportedLngs: [...SUPPORTED_LANGUAGES],
    ns: [...NAMESPACES],
    defaultNS: DEFAULT_NS,
    interpolation: { escapeValue: false },
    returnNull: false,
  });
}

export default i18n;
