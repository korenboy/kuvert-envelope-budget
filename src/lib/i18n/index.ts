// i18next setup. Import once (side effect) in the root layout: `import '@/lib/i18n'`.
// Use `useTranslation('<namespace>')` in components; keys are type-checked (i18next.d.ts).
// Language = the device's language list resolved against SUPPORTED_LANGUAGES, English as fallback.
// Dates, numbers and money are formatted with Intl in `deviceLocaleTag()`, never by hand.
import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import { syncLayoutDirection } from './direction';
import {
  FALLBACK_LANGUAGE,
  PSEUDO_LANGUAGES,
  SUPPORTED_LANGUAGES,
  parsePseudoLocale,
  resolveDeviceLocale,
  type PseudoLanguage,
} from './languages';
import { pseudoLocalizeResources } from './pseudo';
import { DEFAULT_NS, NAMESPACES, resources } from './resources';

export { FALLBACK_LANGUAGE, SUPPORTED_LANGUAGES };

/**
 * Dev-only: `EXPO_PUBLIC_PSEUDO_LOCALE=en-XA` (long accented text) or `en-XB` (same, right to
 * left layout) when starting Metro. Ignored in release builds. See docs/I18N.md.
 */
const pseudo: PseudoLanguage | null = __DEV__ ? parsePseudoLocale(process.env.EXPO_PUBLIC_PSEUDO_LOCALE) : null;

const device = resolveDeviceLocale(getLocales(), SUPPORTED_LANGUAGES, FALLBACK_LANGUAGE);

/** The UI language in use ('en', later 'de', …; or a pseudo-locale in a dev run). */
export const appLanguage: string = pseudo ?? device.language;

/** Device language if supported, else English. */
export function deviceLanguage(): string {
  return device.language;
}

/**
 * Locale tag for Intl formatting (months, dates, numbers, currency): the device locale when its
 * language is an app language ('de-AT'), otherwise English with the device region ('he-IL' →
 * 'en-IL'), so formats match the UI language instead of mixing in another language's names/digits.
 */
export function deviceLocaleTag(): string {
  return device.formatTag;
}

/** Currency of the device region (onboarding default), or null. */
export function deviceCurrency(): string | null {
  return getLocales()[0]?.currencyCode ?? null;
}

// RTL / LTR follows the UI language (reloads once if the native direction differs).
syncLayoutDirection(appLanguage);

if (!i18n.isInitialized) {
  const pseudoResources =
    pseudo === null ? {} : { [pseudo]: pseudoLocalizeResources(resources.en, pseudo === 'en-XB' ? 'rtl' : 'accented') };
  void i18n.use(initReactI18next).init({
    resources: { ...resources, ...pseudoResources },
    lng: appLanguage,
    fallbackLng: FALLBACK_LANGUAGE,
    supportedLngs: [...SUPPORTED_LANGUAGES, ...(pseudo === null ? [] : PSEUDO_LANGUAGES)],
    ns: [...NAMESPACES],
    defaultNS: DEFAULT_NS,
    interpolation: { escapeValue: false },
    returnNull: false,
  });
}

export default i18n;
