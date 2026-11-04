/// <reference types="node" />
// tailwind.config.js must mirror src/constants/theme.ts exactly, both ways.
// Mapping: camelCase token ↔ nested Tailwind key, `primary` ↔ `primary.DEFAULT` (or a flat
// `primary`), `primarySoft` ↔ `primary.soft`, `surfaceMuted` ↔ `surface.muted`; spacing
// `cardLoose` ↔ `card-loose`; radius/spacing numbers ↔ `<n>px`.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { describe, test } from 'node:test';

import { colors, radius, shadow, shadowElevation, spacing, typography } from '../constants/theme.ts';

type TwColors = Record<string, string | Record<string, string>>;

const require = createRequire(import.meta.url);
const tailwind = require('../../tailwind.config.js') as {
  theme: {
    extend: {
      colors: TwColors;
      borderRadius: Record<string, string>;
      spacing: Record<string, string>;
    };
  };
};
const { extend } = tailwind.theme;

const camel = (kebab: string) => kebab.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Tailwind colors flattened to theme.ts token names. */
function flattenTailwindColors(tw: TwColors): Map<string, string> {
  const out = new Map<string, string>();
  for (const [key, value] of Object.entries(tw)) {
    const base = camel(key);
    if (typeof value === 'string') {
      out.set(base, value);
      continue;
    }
    for (const [sub, subValue] of Object.entries(value)) {
      out.set(sub === 'DEFAULT' ? base : base + capitalize(camel(sub)), subValue);
    }
  }
  return out;
}

function diff(theme: Map<string, string>, tw: Map<string, string>, what: string): string[] {
  const problems: string[] = [];
  for (const [token, value] of theme) {
    if (!tw.has(token)) problems.push(`${what} "${token}" (${value}) is missing in tailwind.config.js`);
    else if (tw.get(token)!.toLowerCase() !== value.toLowerCase())
      problems.push(`${what} "${token}": theme.ts ${value} ≠ tailwind ${tw.get(token)}`);
  }
  for (const [token, value] of tw) {
    if (!theme.has(token)) problems.push(`tailwind ${what} "${token}" (${value}) is missing in theme.ts`);
  }
  return problems;
}

function luminance(hex: string): number {
  const channel = (offset: number) => {
    const c = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

describe('theme drift (theme.ts ↔ tailwind.config.js)', () => {
  test('colors match both ways', () => {
    const problems = diff(new Map(Object.entries(colors)), flattenTailwindColors(extend.colors), 'color');
    assert.deepEqual(problems, []);
  });

  test('radius matches both ways', () => {
    const theme = new Map(Object.entries(radius).map(([k, v]) => [k, `${v}px`]));
    const tw = new Map(Object.entries(extend.borderRadius).map(([k, v]) => [camel(k), v]));
    assert.deepEqual(diff(theme, tw, 'radius'), []);
  });

  test('spacing matches both ways', () => {
    const theme = new Map(Object.entries(spacing).map(([k, v]) => [k, `${v}px`]));
    const tw = new Map(Object.entries(extend.spacing).map(([k, v]) => [camel(k), v]));
    assert.deepEqual(diff(theme, tw, 'spacing'), []);
  });
});

describe('theme sanity', () => {
  test('every shadow has an Android elevation fallback', () => {
    for (const token of Object.keys(shadow)) {
      assert.ok((shadowElevation as Record<string, number>)[token] > 0, token);
    }
  });

  test('type scale line heights fit their sizes', () => {
    for (const [variant, { fontSize, lineHeight }] of Object.entries(typography)) {
      assert.ok(lineHeight >= fontSize, variant);
    }
  });

  test('text colors meet WCAG AA (4.5:1) as documented in theme.ts', () => {
    const checks: [string, string, string][] = [
      ['text on background', colors.text, colors.background],
      ['text on surface', colors.text, colors.surface],
      ['textMuted on background', colors.textMuted, colors.background],
      ['textMuted on surface', colors.textMuted, colors.surface],
      ['textMuted on surfaceMuted', colors.textMuted, colors.surfaceMuted],
      ['primary on background', colors.primary, colors.background],
      ['primaryForeground on primary', colors.primaryForeground, colors.primary],
      ['primary on primarySoft', colors.primary, colors.primarySoft],
      ['danger on background', colors.danger, colors.background],
      ['danger on surface', colors.danger, colors.surface],
      ['warning on background', colors.warning, colors.background],
      ['success on background', colors.success, colors.background],
      ['placeholder on surface', colors.placeholder, colors.surface],
    ];
    for (const [name, foreground, background] of checks) {
      const ratio = contrast(foreground, background);
      assert.ok(ratio >= 4.5, `${name}: ${ratio.toFixed(2)}`);
    }
  });
});
