/// <reference types="node" />
/**
 * Localized Info.plist strings: every shipped language except English has locales/<lng>.json with the
 * Face ID text, and app.config.ts wires them (`locales`) and the language list (CFBundleLocalizations).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';

import { SUPPORTED_LANGUAGES } from '../lib/i18n/languages.ts';
import { ROOT } from './scan.ts';

describe('Info.plist locales', () => {
  const config = readFileSync(join(ROOT, 'app.config.ts'), 'utf8');
  test('app.config.ts passes the language list and the locale files', () => {
    assert.match(config, /supportedLocales:\s*\[\.\.\.SUPPORTED_LANGUAGES\]/);
    assert.match(config, /locales:\s*Object\.fromEntries\(/);
    assert.match(config, /\.\/locales\/\$\{language\}\.json/);
  });
  for (const language of SUPPORTED_LANGUAGES.filter((l) => l !== 'en')) {
    test(`${language}: locales/${language}.json has the Face ID text, kept Kuvert and Face ID untranslated`, () => {
      const file = JSON.parse(readFileSync(join(ROOT, 'locales', `${language}.json`), 'utf8')) as Record<string, string>;
      const text = file.NSFaceIDUsageDescription;
      assert.equal(typeof text, 'string');
      assert.doesNotMatch(text, /TODO/);
      assert.ok(text.includes('Kuvert') && text.includes('Face ID'), text);
    });
  }
});
