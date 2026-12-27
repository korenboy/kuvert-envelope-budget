/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { SUPPORTED_LANGUAGES } from './languages.ts';
import { CardinalPluralRules, hasPluralRule, installPluralRules } from './plural-rules.ts';

const SAMPLES = [...Array.from({ length: 1205 }, (_, i) => i), 0.5, 1.5, 2.5, 3.5, 1_000_000, 1_000_001, 1_000_003, 2_000_000];

describe('plural rules (Hermes has no Intl.PluralRules)', () => {
  for (const language of SUPPORTED_LANGUAGES) {
    test(`${language}: has its own rule, identical to Intl.PluralRules`, () => {
      assert.ok(hasPluralRule(language), `add a rule for ${language}`);
      const real = new Intl.PluralRules(language);
      const ours = new CardinalPluralRules(language);
      for (const n of SAMPLES) assert.equal(ours.select(n), real.select(n), `${language} ${n}`);
      assert.deepEqual([...ours.resolvedOptions().pluralCategories].sort(), [...real.resolvedOptions().pluralCategories].sort());
    });
  }

  test('installs only when the engine has none', () => {
    const missing: { PluralRules?: unknown } = {};
    assert.equal(installPluralRules(missing), true);
    assert.equal(missing.PluralRules, CardinalPluralRules);
    assert.equal(installPluralRules(missing), false);
    assert.equal(installPluralRules(), false);
  });
});
