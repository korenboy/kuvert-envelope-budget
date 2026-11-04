/// <reference types="node" />
/**
 * i18n coverage: every translation key used in src/**\/*.{ts,tsx} exists in
 * src/lib/i18n/locales/en/<ns>.json, and every JSON key is used somewhere.
 *
 * Keys are compared namespace-prefixed: `ns:key.path`. What counts as a use:
 * - `t('key')`, `t("key")`, `` t(`key`) `` (and aliases `const { t: tc } = useTranslation(...)`,
 *   `i18n.t(...)`, `i18next.t(...)`). A key without `ns:` resolves against the file's namespaces:
 *   every `useTranslation('ns')` / `useTranslation(['ns', ...])` / `TFunction<'ns'>` in the file
 *   (first one is the default; no namespace at all → `common`). `t('key', { ns: 'x' })` uses `x`.
 * - `t('ns:key')` and `i18nKey="key"` / `i18nKey="ns:key"` (`<Trans>`).
 * - Any string literal that is a full `ns:key.path` (e.g. `{ labelKey: 'settings:rows.export' }`).
 * - `$t(ns:key)` nesting inside the JSON values.
 * - Plurals: code uses `items`, JSON has `items_one` / `items_other` (also `_zero`, `_two`,
 *   `_few`, `_many`, `_ordinal_*`).
 * - A key that names an object (`returnObjects`) uses everything under it.
 * - Every key in `errors` is used (error codes are looked up dynamically: `errors:${code}`).
 * - Dynamic keys: add a marker comment where the key is built, e.g.
 *     // i18n-dynamic: onboarding:templates.*
 *   `prefix.*` marks every key under the prefix as used; without `*` it marks one exact key.
 *   Several markers can be separated by commas.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';

import { ROOT, sourceFiles, stripComments } from './scan.ts';

const LOCALE_DIR = join(ROOT, 'src/lib/i18n/locales/en');
const DEFAULT_NS = 'common';
/** Namespaces whose keys are all treated as used. */
const DYNAMIC_NAMESPACES = ['errors'];
const PLURAL_SUFFIX = /_(?:ordinal_)?(?:zero|one|two|few|many|other)$/;

// ---------------------------------------------------------------------------------------------
// JSON

function flatten(value: unknown, prefix: string, out: Map<string, string>) {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    for (const [k, v] of Object.entries(value)) flatten(v, prefix.endsWith(':') ? prefix + k : `${prefix}.${k}`, out);
  } else {
    out.set(prefix, typeof value === 'string' ? value : JSON.stringify(value));
  }
}

function loadLocale(): { namespaces: string[]; keys: Map<string, string> } {
  const keys = new Map<string, string>();
  const namespaces: string[] = [];
  for (const file of readdirSync(LOCALE_DIR).filter((f) => f.endsWith('.json')).sort()) {
    const ns = file.replace(/\.json$/, '');
    namespaces.push(ns);
    flatten(JSON.parse(readFileSync(join(LOCALE_DIR, file), 'utf8')), `${ns}:`, keys);
  }
  return { namespaces, keys };
}

// ---------------------------------------------------------------------------------------------
// Code

export type KeyUse = { key: string; namespaces: string[]; explicitNs?: string; file: string };
export type Extracted = { uses: KeyUse[]; fullKeyLiterals: string[]; markers: string[] };

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Extracts translation key uses from one file. `raw` keeps comments (markers live there). */
export function extractKeys(raw: string, file: string, knownNamespaces: string[]): Extracted {
  const code = stripComments(raw);
  const markers = [...raw.matchAll(/i18n-dynamic:([^\n]*)/g)].flatMap((m) =>
    m[1]
      .replace(/\*\/.*$/, '')
      .split(',')
      .map((s) => s.trim())
      .filter((s) => /^[\w-]+:[\w.-]*\*?$/.test(s)),
  );

  // File namespaces, in order of appearance. An entry is `ns`, or `ns:prefix` for keyPrefix.
  const namespaces: string[] = [];
  const addNs = (ns: string) => {
    if (!namespaces.includes(ns)) namespaces.push(ns);
  };
  for (const m of code.matchAll(/useTranslation\(\s*(?:(['"])(\w+)\1|\[([^\]]*)\])?([^)]*)\)/g)) {
    const keyPrefix = /keyPrefix\s*:\s*['"]([\w.-]+)['"]/.exec(m[4] ?? '')?.[1];
    const list = m[2] ? [m[2]] : [...(m[3] ?? '').matchAll(/['"](\w+)['"]/g)].map((n) => n[1]);
    if (list.length === 0) list.push(DEFAULT_NS);
    for (const ns of list) addNs(keyPrefix ? `${ns}:${keyPrefix}` : ns);
  }
  for (const m of code.matchAll(/TFunction<\s*(['"])(\w+)\1/g)) addNs(m[2]);
  if (namespaces.length === 0) addNs(DEFAULT_NS);

  // Callee names: t, aliases from `const { t: alias } = useTranslation(...)`, i18n.t, i18next.t.
  const callees = new Set(['t']);
  for (const m of code.matchAll(/\{([^{}]*)\}\s*=\s*useTranslation\b/g)) {
    for (const a of m[1].matchAll(/\bt\s*:\s*(\w+)/g)) callees.add(a[1]);
  }
  const calleeRe = [...callees].map(escapeRe).join('|');
  const callRe = new RegExp(
    `(?:(?<![\\w.$])(?:${calleeRe})|\\bi18n(?:ext)?\\.t)\\(\\s*(['"\`])((?:(?!\\1)[^\\\\\\n]|\\\\.)*)\\1`,
    'g',
  );

  const uses: KeyUse[] = [];
  for (const m of code.matchAll(callRe)) {
    const key = m[2];
    if (m[1] === '`' && key.includes('${')) continue; // dynamic: needs an i18n-dynamic marker
    const after = code.slice((m.index ?? 0) + m[0].length, (m.index ?? 0) + m[0].length + 300);
    const nsOption = /^\s*,\s*\{[^}]*?\bns\s*:\s*['"](\w+)['"]/.exec(after);
    uses.push({ key, namespaces, explicitNs: nsOption?.[1], file });
  }
  for (const m of code.matchAll(/\bi18nKey=\{?\s*(['"`])([^'"`]+)\1/g)) {
    uses.push({ key: m[2], namespaces, file });
  }

  const nsAlt = knownNamespaces.map(escapeRe).join('|');
  const fullKeyLiterals = [...code.matchAll(new RegExp(`(['"\`])((?:${nsAlt}):[\\w.-]+)\\1`, 'g'))].map((m) => m[2]);
  return { uses, fullKeyLiterals, markers };
}

// ---------------------------------------------------------------------------------------------
// Resolution

function analyze() {
  const { namespaces: knownNs, keys } = loadLocale();
  const jsonKeys = [...keys.keys()];
  const used = new Set<string>();
  const missing: string[] = [];

  /** JSON keys covered by `full` (exact, plural forms, or children of an object key). */
  const covered = (full: string) =>
    jsonKeys.filter(
      (k) => k === full || k.startsWith(`${full}.`) || (PLURAL_SUFFIX.test(k) && k.replace(PLURAL_SUFFIX, '') === full),
    );

  const splitNs = (key: string): [string, string] | null => {
    const i = key.indexOf(':');
    if (i > 0 && knownNs.includes(key.slice(0, i))) return [key.slice(0, i), key.slice(i + 1)];
    return null;
  };

  const markers: string[] = [];
  for (const file of sourceFiles('src')) {
    const extracted = extractKeys(file.text, file.path, knownNs);
    markers.push(...extracted.markers);
    for (const use of extracted.uses) {
      const prefixed = splitNs(use.key);
      const candidates = prefixed
        ? [`${prefixed[0]}:${prefixed[1]}`]
        : (use.explicitNs ? [use.explicitNs] : use.namespaces).map((ns) => `${ns}${ns.includes(':') ? '.' : ':'}${use.key}`);
      const hit = candidates.find((c) => covered(c).length > 0);
      if (hit) covered(hit).forEach((k) => used.add(k));
      else missing.push(`${candidates[0]}  (${use.file})`);
    }
    for (const full of extracted.fullKeyLiterals) {
      const hits = covered(full);
      if (hits.length > 0) hits.forEach((k) => used.add(k));
      else missing.push(`${full}  (${file.path})`);
    }
  }

  // $t(ns:key) nesting inside JSON values.
  for (const value of keys.values()) {
    for (const m of value.matchAll(/\$t\(\s*([\w-]+:[\w.-]+)/g)) covered(m[1]).forEach((k) => used.add(k));
  }

  const isMarked = (key: string) =>
    markers.some((marker) => (marker.endsWith('*') ? key.startsWith(marker.slice(0, -1)) : covered(marker).includes(key)));
  const isDynamicNs = (key: string) => DYNAMIC_NAMESPACES.some((ns) => key.startsWith(`${ns}:`));

  const unused = jsonKeys.filter((k) => !used.has(k) && !isDynamicNs(k) && !isMarked(k));
  return { missing: [...new Set(missing)].sort(), unused: unused.sort() };
}

// ---------------------------------------------------------------------------------------------

describe('i18n keys', () => {
  test('extractor understands the supported patterns', () => {
    const sample = [
      "const { t } = useTranslation(['envelopes', 'common']);",
      "const { t: tc } = useTranslation('common');",
      "const { t: tr } = useTranslation('settings', { keyPrefix: 'rows' });",
      "t('title'); t(\"detail.header\"); t(`list.empty`); tc('actions.save'); tr('export');",
      "t('count', { count: 2, ns: 'transactions' }); t('paywall:title');",
      '<Trans i18nKey="assign:hint" />',
      "const row = { labelKey: 'settings:rows.export' };",
      't(`templates.${id}`); // i18n-dynamic: onboarding:templates.*',
      "// t('commented.out')",
    ].join('\n');
    const { uses, fullKeyLiterals, markers } = extractKeys(sample, 'x.tsx', ['common', 'envelopes', 'paywall', 'settings', 'assign', 'transactions', 'onboarding']);
    assert.deepEqual(
      uses.map((u) => u.key),
      ['title', 'detail.header', 'list.empty', 'actions.save', 'export', 'count', 'paywall:title', 'assign:hint'],
    );
    assert.deepEqual(uses[0].namespaces, ['envelopes', 'common', 'settings:rows']);
    assert.equal(uses[5].explicitNs, 'transactions');
    assert.deepEqual(fullKeyLiterals, ['paywall:title', 'assign:hint', 'settings:rows.export']);
    assert.deepEqual(markers, ['onboarding:templates.*']);
  });

  const { missing, unused } = analyze();

  test('every key used in code exists in locales/en', () => {
    assert.ok(missing.length === 0, `Keys used in code but missing in src/lib/i18n/locales/en:\n  ${missing.join('\n  ')}`);
  });

  test('every key in locales/en is used in code', () => {
    assert.ok(
      unused.length === 0,
      `Keys in src/lib/i18n/locales/en never used in code (remove them, or mark dynamic keys with ` +
        `"// i18n-dynamic: ns:prefix.*"):\n  ${unused.join('\n  ')}`,
    );
  });
});
