/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { pseudoLocalize, pseudoLocalizeResources } from './pseudo.ts';

describe('pseudoLocalize', () => {
  test('accents, brackets and about 40% more text', () => {
    const out = pseudoLocalize('Save changes');
    assert.ok(out.startsWith('[Šàṽé çĥàñĝéš'), out);
    assert.ok(out.endsWith(']'));
    assert.ok(out.length >= 'Save changes'.length * 1.4 + 2, out);
    assert.doesNotMatch(out.replace(/[^\x00-\x7f]/g, ''), /Save/);
  });
  test('placeholders and nested lookups survive untouched', () => {
    const out = pseudoLocalize('Spent {{spent}} of {{target}} · $t(common:app)');
    for (const token of ['{{spent}}', '{{target}}', '$t(common:app)']) assert.ok(out.includes(token), `${token} in ${out}`);
    assert.ok(pseudoLocalize('{{count, number}} left').includes('{{count, number}}'));
  });
  test('RTL mode wraps in right-to-left marks', () => {
    const out = pseudoLocalize('Hello', 'rtl');
    assert.ok(out.startsWith('‏[') && out.endsWith(']‏'));
  });
  test('empty string stays empty', () => {
    assert.equal(pseudoLocalize(''), '');
  });
});

describe('pseudoLocalizeResources', () => {
  test('keeps the shape, including plural keys; only strings change', () => {
    const out = pseudoLocalizeResources({ a: { count_one: '{{count}} item', count_other: '{{count}} items' }, n: 3 });
    assert.deepEqual(Object.keys(out.a), ['count_one', 'count_other']);
    assert.ok(out.a.count_one.includes('{{count}}'));
    assert.equal(out.n, 3);
  });
});
