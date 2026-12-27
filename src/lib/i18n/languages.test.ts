/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
  isRtlLanguage,
  matchSupportedLanguage,
  parsePseudoLocale,
  parseTag,
  resolveDeviceLocale,
} from './languages.ts';

describe('parseTag', () => {
  test('language, script, region, extensions', () => {
    assert.deepEqual(parseTag('pt-BR'), { language: 'pt', script: null, region: 'BR' });
    assert.deepEqual(parseTag('zh_hant_tw'), { language: 'zh', script: 'Hant', region: 'TW' });
    assert.deepEqual(parseTag('en-US-u-ca-gregory'), { language: 'en', script: null, region: 'US' });
    assert.deepEqual(parseTag('es-419'), { language: 'es', script: null, region: '419' });
    assert.deepEqual(parseTag(''), { language: '', script: null, region: null });
  });
});

describe('isRtlLanguage', () => {
  test('RTL languages, scripts and the pseudo RTL locale', () => {
    for (const tag of ['ar', 'ar-EG', 'he-IL', 'iw', 'fa-IR', 'ur-PK', 'ku-Arab', 'pa-Arab', 'en-XB']) assert.equal(isRtlLanguage(tag), true, tag);
    for (const tag of ['en', 'en-US', 'de-DE', 'zh-Hans', 'ja', 'pa-Guru', 'en-XA']) assert.equal(isRtlLanguage(tag), false, tag);
  });
});

describe('matchSupportedLanguage', () => {
  const shipped = ['en', 'de', 'pt-BR', 'zh-Hans', 'zh-Hant', 'ar'];
  test('exact, language-only and region variants', () => {
    assert.equal(matchSupportedLanguage('de-AT', shipped), 'de');
    assert.equal(matchSupportedLanguage('pt-BR', shipped), 'pt-BR');
    assert.equal(matchSupportedLanguage('pt-PT', shipped), 'pt-BR');
    assert.equal(matchSupportedLanguage('en-GB', shipped), 'en');
    assert.equal(matchSupportedLanguage('AR-eg', shipped), 'ar');
  });
  test('Chinese keeps its script', () => {
    assert.equal(matchSupportedLanguage('zh-CN', shipped), 'zh-Hans');
    assert.equal(matchSupportedLanguage('zh-Hans-CN', shipped), 'zh-Hans');
    assert.equal(matchSupportedLanguage('zh-TW', shipped), 'zh-Hant');
    assert.equal(matchSupportedLanguage('zh-HK', shipped), 'zh-Hant');
    assert.equal(matchSupportedLanguage('zh-TW', ['en', 'zh-Hans']), null);
  });
  test('unsupported or empty tags', () => {
    assert.equal(matchSupportedLanguage('fr-FR', shipped), null);
    assert.equal(matchSupportedLanguage('', shipped), null);
  });
});

describe('resolveDeviceLocale', () => {
  test('English only (today): any device gets English, formats keep the device region', () => {
    assert.deepEqual(resolveDeviceLocale([{ languageTag: 'en-US' }], ['en']), { language: 'en', formatTag: 'en-US' });
    assert.deepEqual(resolveDeviceLocale([{ languageTag: 'en-GB' }], ['en']), { language: 'en', formatTag: 'en-GB' });
    assert.deepEqual(resolveDeviceLocale([{ languageTag: 'he-IL', regionCode: 'IL' }], ['en']), { language: 'en', formatTag: 'en-IL' });
    assert.deepEqual(resolveDeviceLocale([{ languageTag: 'ja' }], ['en']), { language: 'en', formatTag: 'en-US' });
    assert.deepEqual(resolveDeviceLocale([], ['en']), { language: 'en', formatTag: 'en-US' });
  });
  test('English further down the list keeps the device region formats', () => {
    const shipped = ['en', 'ar'];
    const pick = (...tags: string[]) => resolveDeviceLocale(tags.map((languageTag) => ({ languageTag, regionCode: 'IL' })), shipped);
    assert.deepEqual(pick('he-IL', 'en-US'), { language: 'en', formatTag: 'en-IL' });
    assert.deepEqual(pick('he-IL', 'en-US', 'ar-AE'), { language: 'en', formatTag: 'en-IL' });
    assert.deepEqual(pick('en-US', 'ar-AE'), { language: 'en', formatTag: 'en-US' });
  });
  test('walks the preferred languages in order', () => {
    const shipped = ['en', 'de'];
    assert.deepEqual(resolveDeviceLocale([{ languageTag: 'fr-FR' }, { languageTag: 'de-AT' }], shipped), { language: 'de', formatTag: 'de-AT' });
    assert.deepEqual(resolveDeviceLocale([{ languageTag: 'fr-FR', regionCode: 'FR' }, { languageTag: 'ja-JP' }], shipped), { language: 'en', formatTag: 'en-FR' });
  });
});

describe('shipped languages', () => {
  test('the real list resolves the launch markets', () => {
    const pick = (tag: string) => resolveDeviceLocale([{ languageTag: tag }]).language;
    assert.equal(pick('ar-AE'), 'ar');
    assert.equal(pick('ar-SA'), 'ar');
    assert.equal(pick('zh-TW'), 'zh-Hant');
    assert.equal(pick('zh-Hant-HK'), 'zh-Hant');
    assert.equal(pick('zh-SG'), 'zh-Hans');
    assert.equal(pick('zh-Hans-CN'), 'zh-Hans');
    assert.equal(pick('fr-CA'), 'fr-CA');
    assert.equal(pick('fr-FR'), 'fr-CA');
    assert.equal(pick('en-AU'), 'en');
    assert.equal(pick('he-IL'), 'en');
    assert.equal(pick('km-KH'), 'en');
  });
});

describe('parsePseudoLocale', () => {
  test('only the two pseudo locales', () => {
    assert.equal(parsePseudoLocale('en-XA'), 'en-XA');
    assert.equal(parsePseudoLocale(' EN-xb '), 'en-XB');
    assert.equal(parsePseudoLocale('de'), null);
    assert.equal(parsePseudoLocale(undefined), null);
  });
});
