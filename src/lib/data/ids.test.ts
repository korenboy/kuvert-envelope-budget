/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { base32, counterIdGenerator, createIdGenerator, defaultRandomBytes, seededRandomBytes } from './ids.ts';

test('base32 matches RFC 4648 (lowercase, no padding)', () => {
  const enc = (s: string) => base32(new TextEncoder().encode(s));
  assert.equal(enc(''), '');
  assert.equal(enc('f'), 'my');
  assert.equal(enc('fo'), 'mzxq');
  assert.equal(enc('foo'), 'mzxw6');
  assert.equal(enc('foob'), 'mzxw6yq');
  assert.equal(enc('fooba'), 'mzxw6ytb');
  assert.equal(enc('foobar'), 'mzxw6ytboi');
  assert.equal(base32(new Uint8Array(16).fill(255)), '77777777777777777777777774');
});

test('16-byte ids are 26 chars and unique', () => {
  const next = createIdGenerator(defaultRandomBytes());
  const ids = new Set(Array.from({ length: 2000 }, next));
  assert.equal(ids.size, 2000);
  for (const id of ids) assert.match(id, /^[a-z2-7]{26}$/);
});

test('seeded generator is deterministic; counter is readable', () => {
  const a = createIdGenerator(seededRandomBytes(42));
  const b = createIdGenerator(seededRandomBytes(42));
  assert.equal(a(), b());
  assert.notEqual(a(), a());
  const c = counterIdGenerator('t');
  assert.deepEqual([c(), c()], ['t1', 't2']);
});

test('the byte source is injectable (expo-crypto getRandomBytes shape)', () => {
  const calls: number[] = [];
  const next = createIdGenerator((n) => {
    calls.push(n);
    return new Uint8Array(n);
  });
  assert.equal(next(), 'a'.repeat(26));
  assert.deepEqual(calls, [16]);
});
