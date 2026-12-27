// Language tags: which app languages exist, which one a device gets, which are right-to-left.
// Pure module (no React Native / Expo imports, erasable TypeScript), tested with node:test.
// Adding a language: see docs/I18N.md.

/** App languages that ship translations. Must match the keys of `resources` (checked by a test). */
export const SUPPORTED_LANGUAGES: readonly string[] = ['en', 'ar', 'zh-Hant', 'zh-Hans', 'fr-CA'];

/** Used when no device language is supported, and for any key a translation is missing. */
export const FALLBACK_LANGUAGE = 'en';

/**
 * Dev-only pseudo-locales (Android naming). `en-XA`: accented, ~40% longer text, to catch cut-off
 * text. `en-XB`: the same text with a right-to-left layout, to catch RTL bugs before any real
 * RTL translation exists. Never offered to users; see `pseudo.ts` and docs/I18N.md.
 */
export const PSEUDO_LANGUAGES = ['en-XA', 'en-XB'] as const;
export type PseudoLanguage = (typeof PSEUDO_LANGUAGES)[number];

export function isPseudoLanguage(value: unknown): value is PseudoLanguage {
  return typeof value === 'string' && (PSEUDO_LANGUAGES as readonly string[]).includes(value);
}

/** Languages written right to left (ISO 639 codes). */
const RTL_LANGUAGES = new Set(['ar', 'he', 'iw', 'fa', 'ur', 'ps', 'sd', 'ug', 'yi', 'dv', 'ckb', 'ku-arab']);
const RTL_SCRIPTS = new Set(['Arab', 'Hebr', 'Thaa', 'Syrc', 'Nkoo', 'Adlm']);

export type ParsedTag = { language: string; script: string | null; region: string | null };

/** Splits a BCP 47 / POSIX-style tag ("pt-BR", "zh_Hant_TW", "en-US-u-ca-gregory"). Lenient. */
export function parseTag(tag: string): ParsedTag {
  const parts = tag.trim().split(/[-_]/).filter((p) => p !== '');
  const language = (parts.shift() ?? '').toLowerCase();
  let script: string | null = null;
  let region: string | null = null;
  for (const part of parts) {
    if (part.length === 1) break; // extension ("u-ca-gregory", "x-private") starts: ignore the rest
    if (script === null && region === null && /^[A-Za-z]{4}$/.test(part)) {
      script = part[0].toUpperCase() + part.slice(1).toLowerCase();
    } else if (region === null && /^([A-Za-z]{2}|\d{3})$/.test(part)) {
      region = part.toUpperCase();
    }
  }
  return { language, script, region };
}

/** Chinese needs a script to pick a translation: Traditional for TW/HK/MO, else Simplified. */
function withDefaultScript(tag: ParsedTag): ParsedTag {
  if (tag.language !== 'zh' || tag.script !== null) return tag;
  const traditional = tag.region === 'TW' || tag.region === 'HK' || tag.region === 'MO';
  return { ...tag, script: traditional ? 'Hant' : 'Hans' };
}

function build(tag: ParsedTag, withScript: boolean, withRegion: boolean): string {
  return [tag.language, withScript ? tag.script : null, withRegion ? tag.region : null].filter((p) => p !== null && p !== '').join('-');
}

/** True when text in this language (or pseudo-locale) runs right to left. */
export function isRtlLanguage(tag: string): boolean {
  if (tag.trim().toLowerCase() === 'en-xb') return true;
  const parsed = parseTag(tag);
  if (parsed.script !== null) return RTL_SCRIPTS.has(parsed.script);
  return RTL_LANGUAGES.has(parsed.language);
}

/**
 * The supported language that serves a device language tag, or null. Order: exact tag
 * (`pt-BR`), language + script (`zh-Hans`), language + region, bare language (`pt`), then any
 * supported variant of the same language (device `pt-PT` → shipped `pt-BR`). Chinese never
 * crosses scripts (Traditional device does not get Simplified).
 */
export function matchSupportedLanguage(tag: string, supported: readonly string[] = SUPPORTED_LANGUAGES): string | null {
  const wanted = withDefaultScript(parseTag(tag));
  if (wanted.language === '') return null;
  const canonical = new Map<string, string>();
  for (const entry of supported) canonical.set(build(withDefaultScript(parseTag(entry)), true, true).toLowerCase(), entry);
  const tries = [build(wanted, true, true), build(wanted, true, false), build(wanted, false, true), build(wanted, false, false)];
  for (const candidate of tries) {
    const hit = canonical.get(candidate.toLowerCase());
    if (hit !== undefined) return hit;
  }
  for (const entry of supported) {
    const parsed = withDefaultScript(parseTag(entry));
    if (parsed.language !== wanted.language) continue;
    if (wanted.language === 'zh' && parsed.script !== wanted.script) continue;
    return entry;
  }
  return null;
}

/** The part of expo-localization's `Locale` that resolution needs. */
export type PreferredLocale = { languageTag: string; regionCode?: string | null };

export type ResolvedLocale = {
  /** The UI language: one of `supported`, else the fallback. */
  language: string;
  /**
   * BCP 47 tag for `Intl` (dates, numbers, currency). The device's own tag when its language is
   * supported ('de-AT'); otherwise English with the device region ('he-IL' → 'en-IL'), so a
   * currency or date never mixes in another language's month names or digits.
   */
  formatTag: string;
};

/**
 * Walks the device's language list in order (like iOS does for an app) and resolves the first supported one.
 * English found further down the list counts as the fallback, so formats keep the device region
 * (['he-IL', 'en-US'] in IL → 'en-IL', as in 1.0.1).
 */
export function resolveDeviceLocale(
  preferred: readonly PreferredLocale[],
  supported: readonly string[] = SUPPORTED_LANGUAGES,
  fallback: string = FALLBACK_LANGUAGE,
): ResolvedLocale {
  for (const [index, locale] of preferred.entries()) {
    const match = matchSupportedLanguage(locale.languageTag, supported);
    if (match === null) continue;
    if (match === fallback && index > 0) break;
    return { language: match, formatTag: locale.languageTag };
  }
  const region = preferred[0]?.regionCode ?? parseTag(preferred[0]?.languageTag ?? '').region;
  return { language: fallback, formatTag: region ? `${fallback}-${region}` : `${fallback}-US` };
}

/** Value of the dev-only pseudo-locale switch (`EXPO_PUBLIC_PSEUDO_LOCALE`), or null. */
export function parsePseudoLocale(value: string | undefined | null): PseudoLanguage | null {
  const wanted = (value ?? '').trim().toLowerCase();
  return PSEUDO_LANGUAGES.find((p) => p.toLowerCase() === wanted) ?? null;
}
