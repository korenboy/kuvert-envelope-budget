/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { ICON_NAMES, ICON_SPECS, shouldMirrorIcon } from './icon-names.ts';

describe('icon map', () => {
  test('back/forward chevrons and arrows are flagged as directional', () => {
    for (const name of ICON_NAMES) {
      const looksDirectional = /chevron-(back|forward)|arrow-(back|forward)/.test(name);
      assert.equal(ICON_SPECS[name].directional, looksDirectional, name);
    }
  });

  test('directional icons mirror in RTL only', () => {
    assert.equal(shouldMirrorIcon('chevron-forward', 'rtl'), true);
    assert.equal(shouldMirrorIcon('chevron-back', 'rtl'), true);
    assert.equal(shouldMirrorIcon('arrow-back', 'rtl'), true);
    assert.equal(shouldMirrorIcon('chevron-forward', 'ltr'), false);
    assert.equal(shouldMirrorIcon('arrow-back', 'ltr'), false);
  });

  test('symmetric icons never mirror', () => {
    for (const name of ['envelopes', 'plus', 'check', 'x', 'arrow-left-right', 'chevron-up', 'chevron-down'] as const) {
      assert.equal(shouldMirrorIcon(name, 'rtl'), false, name);
      assert.equal(shouldMirrorIcon(name, 'ltr'), false, name);
    }
  });

  test('names are unique kebab-case', () => {
    assert.equal(new Set(ICON_NAMES).size, ICON_NAMES.length);
    for (const name of ICON_NAMES) assert.match(name, /^[a-z]+(-[a-z]+)*$/, name);
  });
});
