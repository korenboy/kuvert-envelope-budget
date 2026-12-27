/// <reference types="node" />
/**
 * store/metadata/<locale>/: every locale folder has the six files, within App Store Connect's
 * limits, keywords in the right format, no leftover TODO. `_template` must stay complete.
 */
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';

import { ROOT } from './scan.ts';

const DIR = join(ROOT, 'store/metadata');
const LIMITS = {
  name: 30,
  subtitle: 30,
  keywords: 100,
  promotional_text: 170,
  description: 4000,
  release_notes: 4000,
} as const;
const FILES = Object.keys(LIMITS) as (keyof typeof LIMITS)[];

// Drafts start with one "# DRAFT, owner review ..." line: a reminder for the owner, not part of the store text.
const DRAFT_LINE = /^# DRAFT, owner review[^\n]*\n/;
const rawText = (locale: string, file: string) => readFileSync(join(DIR, locale, `${file}.txt`), 'utf8');
const read = (locale: string, file: string) => rawText(locale, file).replace(DRAFT_LINE, '').replace(/\n$/, '');
const locales = readdirSync(DIR, { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith('_')).map((d) => d.name);

describe('store metadata', () => {
  test('en-US exists and the template is complete', () => {
    assert.ok(locales.includes('en-US'));
    for (const file of FILES) assert.ok(existsSync(join(DIR, '_template', `${file}.txt`)), `_template/${file}.txt`);
    assert.ok(existsSync(join(DIR, 'README.md')));
  });

  for (const locale of locales) {
    describe(locale, () => {
      test('locale folder name looks like an App Store locale', () => {
        assert.match(locale, /^[a-z]{2,3}(-[A-Za-z0-9]{2,4})?$/);
      });
      test('all files exist, are filled in and within the limits', () => {
        for (const file of FILES) {
          assert.ok(existsSync(join(DIR, locale, `${file}.txt`)), `${locale}/${file}.txt is missing`);
          const text = read(locale, file);
          assert.ok(text.trim() !== '', `${locale}/${file}.txt is empty`);
          assert.doesNotMatch(text, /\bTODO\b/, `${locale}/${file}.txt still has a TODO`);
          assert.ok([...text].length <= LIMITS[file], `${locale}/${file}.txt has ${[...text].length} characters (limit ${LIMITS[file]})`);
          assert.doesNotMatch(text, /^#/m, `${locale}/${file}.txt has a stray comment line (only the first DRAFT line is allowed)`);
        }
      });
      test('drafts carry the DRAFT line in every file, final locales in none', () => {
        const marked = FILES.map((file) => DRAFT_LINE.test(rawText(locale, file)));
        assert.ok(marked.every(Boolean) || !marked.some(Boolean), `${locale}: the DRAFT line must be in all six files or none`);
      });
      test('keywords fit in 100 bytes (UTF-8: Arabic letters are 2 bytes, Chinese characters 3)', () => {
        const bytes = Buffer.byteLength(read(locale, 'keywords'), 'utf8');
        assert.ok(bytes <= 100, `${locale}/keywords.txt is ${bytes} bytes (limit 100)`);
      });
      test('keywords: comma separated, no spaces, no repeats, no word already in name or subtitle', () => {
        const keywords = read(locale, 'keywords');
        assert.doesNotMatch(keywords, /\s/, 'no whitespace in keywords');
        const list = keywords.split(',');
        assert.ok(list.every((k) => k !== ''), 'no empty keyword');
        assert.equal(new Set(list.map((k) => k.toLowerCase())).size, list.length, 'duplicate keyword');
        const used = new Set(`${read(locale, 'name')} ${read(locale, 'subtitle')}`.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean));
        const repeated = list.filter((k) => used.has(k.toLowerCase()));
        assert.deepEqual(repeated, [], 'keywords repeat words of the name or subtitle');
        // Chinese has no spaces between words, so also compare as substrings.
        const nameAndSubtitle = `${read(locale, 'name')}${read(locale, 'subtitle')}`;
        const cjkRepeated = list.filter((k) => /\p{Script=Han}/u.test(k) && nameAndSubtitle.includes(k));
        assert.deepEqual(cjkRepeated, [], 'keywords repeat characters of the name or subtitle');
      });
    });
  }
});
