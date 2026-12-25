// Cardinal plural rules for the shipped languages, for engines without Intl.PluralRules.
// Hermes on iOS has none (checked on the simulator, 2026-12-26). i18next then silently falls back to the
// English rule (1 → "one", else "other"): Arabic gets the wrong form for 2 and 3 to 10, and Chinese, which has no
// "one" form, shows the ENGLISH text for a count of 1.
// Pure module (no React Native imports, erasable TypeScript). Adding a language: add its CLDR rule here;
// plural-rules.test.ts compares every shipped language with the real Intl.PluralRules of Node.

export type PluralCategory = 'zero' | 'one' | 'two' | 'few' | 'many' | 'other';

type Rule = { categories: readonly PluralCategory[]; select: (n: number) => PluralCategory };

const ENGLISH: Rule = { categories: ['one', 'other'], select: (n) => (n === 1 ? 'one' : 'other') };

/** By base language ("fr-CA" → "fr"). CLDR cardinal rules. */
const RULES: Readonly<Record<string, Rule>> = {
  en: ENGLISH,
  zh: { categories: ['other'], select: () => 'other' },
  fr: {
    categories: ['one', 'many', 'other'],
    select: (n) => {
      const whole = Math.trunc(n);
      if (whole === 0 || whole === 1) return 'one';
      return Number.isInteger(n) && n % 1_000_000 === 0 ? 'many' : 'other';
    },
  },
  ar: {
    categories: ['zero', 'one', 'two', 'few', 'many', 'other'],
    select: (n) => {
      if (n === 0) return 'zero';
      if (n === 1) return 'one';
      if (n === 2) return 'two';
      if (!Number.isInteger(n)) return 'other';
      const lastTwo = n % 100;
      if (lastTwo >= 3 && lastTwo <= 10) return 'few';
      return lastTwo >= 11 ? 'many' : 'other';
    },
  },
};

const baseLanguage = (tag: string) => tag.split(/[-_]/)[0].toLowerCase();

export function hasPluralRule(language: string): boolean {
  return RULES[baseLanguage(language)] !== undefined;
}

/** The part of Intl.PluralRules that i18next uses. Unknown languages use the English rule. */
export class CardinalPluralRules {
  private readonly locale: string;
  private readonly rule: Rule;

  constructor(locale?: string | readonly string[]) {
    this.locale = (typeof locale === 'string' ? locale : locale?.[0]) ?? 'en';
    this.rule = RULES[baseLanguage(this.locale)] ?? ENGLISH;
  }

  select(n: number): PluralCategory {
    return this.rule.select(Math.abs(n));
  }

  resolvedOptions(): { locale: string; type: 'cardinal'; pluralCategories: PluralCategory[] } {
    return { locale: this.locale, type: 'cardinal', pluralCategories: [...this.rule.categories] };
  }
}

/** Installs the rules as Intl.PluralRules when the engine has none. Call before i18next starts. */
export function installPluralRules(intl: { PluralRules?: unknown } = Intl): boolean {
  if (typeof intl.PluralRules === 'function') return false;
  intl.PluralRules = CardinalPluralRules;
  return true;
}
