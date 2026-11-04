// Random ids: 16 random bytes, lowercase base32 (RFC 4648 alphabet, no padding) = 26 chars.
// The byte source is injectable: SQLite uses expo-crypto getRandomBytes, memory/tests use
// crypto.getRandomValues or a deterministic generator. Pure module (no Expo imports).
import type { Id } from './types.ts';

export type IdGenerator = () => Id;
export type RandomBytes = (count: number) => Uint8Array;

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz234567';
export const ID_BYTES = 16;

export function base32(bytes: Uint8Array): string {
  let out = '';
  let buffer = 0;
  let bits = 0;
  for (const byte of bytes) {
    buffer = ((buffer << 8) | byte) & 0xffff;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(buffer >> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(buffer << (5 - bits)) & 31];
  return out;
}

export function createIdGenerator(randomBytes: RandomBytes): IdGenerator {
  return () => base32(randomBytes(ID_BYTES));
}

/** Deterministic xorshift32 bytes (tests, demo). Not for production ids. */
export function seededRandomBytes(seed: number): RandomBytes {
  let state = seed >>> 0 || 0x9e3779b9;
  return (count) => {
    const bytes = new Uint8Array(count);
    for (let i = 0; i < count; i += 1) {
      state ^= state << 13;
      state >>>= 0;
      state ^= state >>> 17;
      state ^= state << 5;
      state >>>= 0;
      bytes[i] = state & 0xff;
    }
    return bytes;
  };
}

/** Readable sequential ids for tests: `${prefix}1`, `${prefix}2`, … */
export function counterIdGenerator(prefix = 'id'): IdGenerator {
  let n = 0;
  return () => {
    n += 1;
    return `${prefix}${n}`;
  };
}

type CryptoLike = { getRandomValues<T extends ArrayBufferView>(array: T): T };

/** crypto.getRandomValues when the runtime has it (Node, browsers), else a time-seeded generator. */
export function defaultRandomBytes(): RandomBytes {
  const c = (globalThis as { crypto?: CryptoLike }).crypto;
  if (c !== undefined && typeof c.getRandomValues === 'function') {
    return (count) => c.getRandomValues(new Uint8Array(count));
  }
  return seededRandomBytes((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0);
}

export function isValidId(value: unknown): value is Id {
  return typeof value === 'string' && value.length > 0 && value.length <= 64;
}
