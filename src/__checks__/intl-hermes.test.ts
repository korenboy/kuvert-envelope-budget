/// <reference types="node" />
/**
 * Node has a full Intl, Hermes on iOS does not: no Intl.PluralRules, no formatToParts, and the `calendar` option of
 * DateTimeFormat is ignored (probe on the iOS 26.5 simulator, 2026-12-26). Unit tests in Node cannot see these, so this
 * check keeps the code on the parts that work on both.
 */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { sourceFiles, stripComments } from './scan.ts';

const files = sourceFiles('src').map((f) => ({ path: f.path, code: stripComments(f.text) }));
const offenders = (pattern: RegExp, allowed: string[] = []) =>
  files.filter((f) => !allowed.some((a) => f.path.endsWith(a)) && pattern.test(f.code)).map((f) => f.path);

describe('Intl features missing in Hermes', () => {
  test('every DateTimeFormat goes through gregorianLocale()', () => {
    assert.deepEqual(offenders(/new Intl\.DateTimeFormat\((?!\s*gregorianLocale\()/), []);
  });
  test('formatToParts only in lib/money, where there is a fallback', () => {
    assert.deepEqual(offenders(/\.formatToParts\(/, ['lib/money/index.ts']), []);
  });
  test('Intl.PluralRules is used by i18next only, after installPluralRules()', () => {
    assert.deepEqual(offenders(/new Intl\.PluralRules/), []);
    const index = files.find((f) => f.path.endsWith('lib/i18n/index.ts'));
    assert.ok(index !== undefined && index.code.indexOf('installPluralRules()') > 0);
    assert.ok(index.code.indexOf('installPluralRules()') < index.code.indexOf('i18n.use('));
  });
});
