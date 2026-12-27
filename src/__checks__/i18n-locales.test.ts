/// <reference types="node" />
/**
 * Language parity: every shipped language has the same keys and placeholders as English, every plural
 * key has the plural forms that language needs, and the three lists of languages agree
 * (SUPPORTED_LANGUAGES, `resources`, the folders in src/lib/i18n/locales). With only English
 * shipped this passes trivially; it starts to matter with the first translation.
 */
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';

import { FALLBACK_LANGUAGE, SUPPORTED_LANGUAGES, isPseudoLanguage } from '../lib/i18n/languages.ts';
import { ROOT } from './scan.ts';

const LOCALES = join(ROOT, 'src/lib/i18n/locales');
const PLURAL_SUFFIX = /_(zero|one|two|few|many|other)$/;
const PLACEHOLDER = /\{\{\s*([\w.]+)/g;

type Flat = Map<string, string>;

function flatten(value: unknown, prefix: string, out: Flat): Flat {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    for (const [k, v] of Object.entries(value)) flatten(v, prefix === '' ? k : `${prefix}.${k}`, out);
  } else {
    out.set(prefix, String(value));
  }
  return out;
}

export function loadLanguage(language: string): Flat {
  const out: Flat = new Map();
  const dir = join(LOCALES, language);
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
    flatten(JSON.parse(readFileSync(join(dir, file), 'utf8')), file.replace(/\.json$/, '') + ':', out);
  }
  return out;
}

const placeholders = (text: string) => [...text.matchAll(PLACEHOLDER)].map((m) => m[1]).sort();
const baseKey = (key: string) => key.replace(PLURAL_SUFFIX, '');

/** Problems of `target` against the English `source`; an empty list means parity. */
export function compareLanguage(source: Flat, target: Flat, language: string): string[] {
  const problems: string[] = [];
  const categories = new Intl.PluralRules(language).resolvedOptions().pluralCategories as string[];
  const sourceBases = new Set([...source.keys()].map(baseKey));
  const targetBases = new Map<string, Set<string>>();
  for (const key of target.keys()) {
    const m = PLURAL_SUFFIX.exec(key);
    const base = baseKey(key);
    if (!sourceBases.has(base)) problems.push(`extra key (not in English): ${key}`);
    if (!targetBases.has(base)) targetBases.set(base, new Set());
    targetBases.get(base)?.add(m ? m[1] : '');
  }
  for (const base of sourceBases) {
    const forms = targetBases.get(base);
    if (forms === undefined) {
      problems.push(`missing key: ${base}`);
      continue;
    }
    const isPlural = [...source.keys()].some((k) => baseKey(k) === base && PLURAL_SUFFIX.test(k));
    if (isPlural) {
      for (const category of categories) if (!forms.has(category)) problems.push(`missing plural form ${category}: ${base}`);
    }
  }
  for (const [key, text] of target) {
    // A placeholder is code: a stray bidi mark or non-ASCII character inside {{ }} silently changes its meaning.
    for (const token of text.matchAll(/\{\{[^}]*\}\}/g)) {
      if (/[^\x20-\x7e]/.test(token[0])) problems.push(`non-ASCII character inside placeholder ${JSON.stringify(token[0])}: ${key}`);
    }
    const english = source.get(key) ?? source.get(`${baseKey(key)}_other`);
    if (english === undefined) continue;
    const want = placeholders(english).filter((p) => p !== 'count' || PLURAL_SUFFIX.test(key));
    const got = placeholders(text);
    const missing = want.filter((p) => !got.includes(p));
    if (missing.length > 0) {
      // A singular form may drop {{count}} ("one item" → "ein Eintrag"); anything else may not drop a placeholder.
      const optional = /_(one|zero|two)$/.test(key) ? ['count'] : [];
      const really = missing.filter((p) => !optional.includes(p));
      if (really.length > 0) problems.push(`placeholder ${really.map((p) => `{{${p}}}`).join(', ')} missing: ${key}`);
    }
    if (text.trim() === '') problems.push(`empty text: ${key}`);
  }
  return problems.sort();
}

describe('i18n languages', () => {
  const folders = readdirSync(LOCALES, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();

  test('SUPPORTED_LANGUAGES, locale folders and resources.ts list the same languages', () => {
    assert.deepEqual([...SUPPORTED_LANGUAGES].sort(), folders);
    const resourcesSource = readFileSync(join(ROOT, 'src/lib/i18n/resources.ts'), 'utf8');
    for (const language of SUPPORTED_LANGUAGES) {
      assert.ok(existsSync(join(LOCALES, language)), `folder for ${language}`);
      const key = language.includes('-') ? `'${language}'` : language;
      assert.match(resourcesSource, new RegExp(`(?:^|\\s)${key}: \\{`), `resources.ts has an entry for ${language}`);
    }
  });

  test('English is shipped and is the fallback; no pseudo-locale is shipped', () => {
    assert.ok(SUPPORTED_LANGUAGES.includes(FALLBACK_LANGUAGE));
    assert.deepEqual(SUPPORTED_LANGUAGES.filter(isPseudoLanguage), []);
  });

  const english = loadLanguage(FALLBACK_LANGUAGE);
  for (const language of SUPPORTED_LANGUAGES.filter((l) => l !== FALLBACK_LANGUAGE)) {
    test(`${language} has the same keys, plural forms and placeholders as English`, () => {
      assert.deepEqual(compareLanguage(english, loadLanguage(language), language), []);
    });
  }

  test('the comparison catches missing keys, plural forms, placeholders and extras', () => {
    const source: Flat = new Map([
      ['a:title', 'Hello {{name}}'],
      ['a:count_one', '{{count}} item'],
      ['a:count_other', '{{count}} items'],
    ]);
    const good: Flat = new Map([
      ['a:title', 'Hallo {{name}}'],
      ['a:count_one', 'ein Eintrag'],
      ['a:count_other', '{{count}} Einträge'],
    ]);
    assert.deepEqual(compareLanguage(source, good, 'de'), []);
    const bad: Flat = new Map([
      ['a:title', 'Hallo'],
      ['a:count_one', '{{count}} Eintrag'],
      ['a:extra', 'x'],
    ]);
    assert.deepEqual(compareLanguage(source, bad, 'de'), [
      'extra key (not in English): a:extra',
      'missing plural form other: a:count',
      'placeholder {{name}} missing: a:title',
    ]);
    // Arabic needs six plural forms.
    const arabic: Flat = new Map([['a:title', 'x {{name}}'], ['a:count_one', '{{count}}'], ['a:count_other', '{{count}}']]);
    assert.ok(compareLanguage(source, arabic, 'ar').includes('missing plural form few: a:count'));
  });
});

describe('ar text direction', () => {
  test('a sentence that starts with a Latin word or a name placeholder starts with a right-to-left mark (U+200F)', () => {
    // iOS takes the direction from the first strong letter: without the mark "Kuvert ..." runs left to right.
    const bad = [...loadLanguage('ar')].filter(
      ([, text]) => /[\u0600-\u06FF]/.test(text) && /^[^A-Za-z\u0600-\u06FF\u200F{]*([A-Za-z]|\{\{(?!count))/.test(text),
    );
    assert.deepEqual(bad.map(([key]) => key), []);
  });
});

describe('fr-CA typography', () => {
  test('every ":" followed by text has a non-breaking space before it (outside placeholders)', () => {
    const french = loadLanguage('fr-CA');
    const bad: string[] = [];
    for (const [key, text] of french) {
      const plain = text.replace(/\{\{[^}]*\}\}/g, '');
      if (/(?<!\u00a0):(?=\s|$)/.test(plain) || / :/.test(plain)) bad.push(key);
    }
    assert.deepEqual(bad, []);
  });
});
