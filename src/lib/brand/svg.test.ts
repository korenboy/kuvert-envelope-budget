/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { brand } from '../../constants/theme.ts';
import {
  MARK_VIEWBOX_SIZE,
  buildForegroundSvg,
  buildIconSvg,
  buildMarkSvg,
  buildMonochromeSvg,
  markShapes,
} from './svg.ts';

const brandColors = new Set<string>(Object.values(brand));

/** Every color literal (fill/stroke) in an SVG string. */
function colorsIn(svg: string): string[] {
  return [...svg.matchAll(/(?:fill|stroke)="([^"]+)"/g)].map((m) => m[1]).filter((c) => c !== 'none');
}

function assertWellFormed(svg: string, size: number) {
  assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'), 'root <svg> with namespace');
  assert.ok(svg.endsWith('</svg>'));
  assert.match(svg, new RegExp(`viewBox="0 0 ${MARK_VIEWBOX_SIZE} ${MARK_VIEWBOX_SIZE}"`));
  assert.match(svg, new RegExp(`width="${size}" height="${size}"`));
  // Balanced container tags (every other element is self-closing).
  for (const tag of ['svg', 'g', 'mask']) {
    const opens = (svg.match(new RegExp(`<${tag}[ >]`, 'g')) ?? []).length;
    const closes = (svg.match(new RegExp(`</${tag}>`, 'g')) ?? []).length;
    assert.equal(opens, closes, `<${tag}> balanced`);
  }
  assert.ok(!/NaN|undefined/.test(svg), 'no NaN/undefined values');
}

describe('brand svg', () => {
  test('icon: full-bleed ground square, brand colors only', () => {
    const svg = buildIconSvg({ size: 1024 });
    assertWellFormed(svg, 1024);
    assert.ok(svg.includes(`<rect x="0" y="0" width="100" height="100" fill="${brand.ground}"/>`));
    for (const color of colorsIn(svg)) assert.ok(brandColors.has(color), color);
    for (const color of [brand.ground, brand.envelope, brand.flap, brand.leaf]) {
      assert.ok(svg.includes(`"${color}"`), `uses ${color}`);
    }
  });

  test('mark: rounded tile on transparent, brand colors only', () => {
    const svg = buildMarkSvg({ size: 512 });
    assertWellFormed(svg, 512);
    assert.match(svg, new RegExp(`<rect x="0" y="0" width="100" height="100" rx="[\\d.]+" fill="${brand.ground}"/>`));
    for (const color of colorsIn(svg)) assert.ok(brandColors.has(color), color);
  });

  test('foreground has no ground and scales around the center', () => {
    const svg = buildForegroundSvg({ size: 432, scale: 0.72 });
    assertWellFormed(svg, 432);
    assert.ok(!svg.includes(brand.ground));
    assert.match(svg, /transform="translate\(50 50\) scale\(0\.72\) translate\(-50 -50\)"/);
    for (const color of colorsIn(svg)) assert.ok(brandColors.has(color), color);
  });

  test('icon ground is never scaled', () => {
    const svg = buildIconSvg({ size: 1024, scale: 0.5 });
    assert.ok(svg.indexOf(`fill="${brand.ground}"`) < svg.indexOf('<g transform'));
  });

  test('monochrome is white/black only, with a mask', () => {
    const svg = buildMonochromeSvg({ size: 432, scale: 0.72 });
    assertWellFormed(svg, 432);
    assert.match(svg, /mask="url\(#kuvert-knockout\)"/);
    for (const color of colorsIn(svg)) assert.ok(color === 'white' || color === 'black', color);
  });

  test('shapes stay inside the view box', () => {
    for (const variant of ['icon', 'mark'] as const) {
      for (const shape of markShapes(variant)) {
        const numbers =
          shape.kind === 'rect'
            ? [shape.x, shape.y, shape.x + shape.width, shape.y + shape.height]
            : (shape.d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
        for (const n of numbers) assert.ok(n >= 0 && n <= MARK_VIEWBOX_SIZE, `${variant}: ${n}`);
      }
    }
  });
});
