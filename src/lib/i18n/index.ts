// i18next setup. Import once (side effect) in the root layout: `import '@/lib/i18n'`.
// Use `useTranslation('<namespace>')` in components; keys are type-checked (i18next.d.ts).
// Language = the device's language list resolved against SUPPORTED_LANGUAGES, English as fallback.
// Dates, numbers and money are formatted with Intl in `deviceLocaleTag()`, never by hand.
import { getCalendars, getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import { syncLayoutDirection } from './direction';
import {
  FALLBACK_LANGUAGE,
  PSEUDO_LANGUAGES,
  SUPPORTED_LANGUAGES,
  matchSupportedLanguage,
  parsePseudoLocale,
  resolveDeviceLocale,
  type PseudoLanguage,
} from './languages';
import { installPluralRules } from './plural-rules';
import { pseudoLocalizeResources } from './pseudo';
import { DEFAULT_NS, NAMESPACES, resources } from './resources';

export { FALLBACK_LANGUAGE, SUPPORTED_LANGUAGES };

/**
 * Dev-only: `EXPO_PUBLIC_PSEUDO_LOCALE=en-XA` (long accented text) or `en-XB` (same, right to
 * left layout) when starting Metro. Ignored in release builds. See docs/I18N.md.
 */
const pseudo: PseudoLanguage | null = __DEV__ ? parsePseudoLocale(process.env.EXPO_PUBLIC_PSEUDO_LOCALE) : null;

/** Dev-only: `EXPO_PUBLIC_DEV_LOCALE=ar` runs the app in a shipped language whatever the device language is. */
const devLocale = __DEV__ ? matchSupportedLanguage(process.env.EXPO_PUBLIC_DEV_LOCALE ?? '', SUPPORTED_LANGUAGES) : null;

const resolved = resolveDeviceLocale(getLocales(), SUPPORTED_LANGUAGES, FALLBACK_LANGUAGE);
const device = devLocale === null ? resolved : { language: devLocale, formatTag: devLocale };

/** The UI language in use (a shipped language, or a pseudo-locale in a dev run). */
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

// Hermes has no Intl.PluralRules; i18next needs it for every language but English.
installPluralRules();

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
  // Arabic: counts and percentages use the same digits as the amounts. i18next formats with the UI language ("ar",
  // Latin digits), while money and dates use the device locale ("ar-SA", Arabic-Indic digits).
  if (appLanguage === 'ar') {
    i18n.services.formatter?.add('number', (value, _lng, options) => new Intl.NumberFormat(deviceLocaleTag(), options).format(value));
  }
}

export default i18n;

/** Item separators by language; others use ", ". (Hermes has no Intl.ListFormat, so this is a small table, not Intl.) */
const LIST_SEPARATOR: Readonly<Record<string, string>> = { ar: '، ', 'zh-Hant': '、', 'zh-Hans': '、' };
/** Clause separators (the parts of a spoken label: "name, amount, note"). Chinese uses the full-width comma here. */
const CLAUSE_SEPARATOR: Readonly<Record<string, string>> = { ar: '، ', 'zh-Hant': '，', 'zh-Hans': '，' };

/** Joins short items ("a, b, c" / "أ، ب، ج" / "甲、乙、丙") with the language's own separator. */
export function joinList(items: readonly string[]): string {
  return items.join(LIST_SEPARATOR[appLanguage] ?? ', ');
}

/** Joins the parts of one spoken (VoiceOver) label with the language's own clause separator. */
export function joinClauses(parts: readonly string[]): string {
  return parts.join(CLAUSE_SEPARATOR[appLanguage] ?? ', ');
}

/** The device's first day of the week as expo-localization reports it (1 = Sunday ... 7 = Saturday), or null. */
export function deviceFirstWeekday(): number | null {
  try {
    return getCalendars()[0]?.firstWeekday ?? null;
  } catch {
    return null;
  }
}
