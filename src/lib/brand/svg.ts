// The Kuvert mark: a paper envelope (closed flap) sealed with a small kraft leaf, on deep green.
// Pure module (no React Native): the single source of geometry for the app icon, splash,
// favicon, Android icons (scripts/generate-brand-assets.ts) and <BrandMark> (react-native-svg).
// Colors come only from `brand` in src/constants/theme.ts.
import { brand } from '../../constants/theme.ts';

/** Every shape lives in a 0 0 100 100 view box. */
export const MARK_VIEWBOX_SIZE = 100;
export const MARK_CENTER = MARK_VIEWBOX_SIZE / 2;

/** Corner radius of the rounded tile (`mark` variant), close to the iOS icon mask. */
export const MARK_TILE_RADIUS = 22.4;

/** Envelope body (paper). */
export const MARK_ENVELOPE = { x: 17, y: 27, width: 66, height: 46, rx: 5 } as const;

/** Closed flap: the top edge with the body's rounded corners, folding down to a soft point. */
export const MARK_FLAP_D = 'M17 32 Q17 27 22 27 H78 Q83 27 83 32 L54 53.1 Q50 56 46 53.1 Z';

/** The flap's fold line (used by the monochrome icon, where there is no second paper color). */
export const MARK_FOLD_D = 'M19.5 31.5 L50 54 L80.5 31.5';

/** Kraft leaf that seals the flap tip, pointing up and to the right. */
export const MARK_LEAF_D = 'M41 66 C41 54.5 47.5 47 60 47 C60 59.5 52.5 66 41 66 Z';

/** Short kraft stem from the leaf's base, so it reads as a leaf at small sizes. */
export const MARK_STEM_D = 'M42.5 64.5 L37.5 69.5';
export const MARK_STEM_WIDTH = 2.4;

/** Paper halo around the leaf, so it reads as a cutout on both the flap and the body. */
export const MARK_LEAF_HALO_WIDTH = 3;

/** The leaf's midrib, in paper color. */
export const MARK_MIDRIB_D = 'M45 62 L55.5 51.5';
export const MARK_MIDRIB_WIDTH = 1.4;

export type MarkVariant = 'icon' | 'mark';

/**
 * The colored shapes in paint order, shared by the SVG strings and <BrandMark>.
 * `icon`: full-bleed square ground (the OS applies its own mask).
 * `mark`: rounded ground tile on transparent (splash, in-app logo on paper backgrounds).
 */
export type MarkShape =
  | { kind: 'rect'; x: number; y: number; width: number; height: number; rx: number; fill: string }
  | { kind: 'path'; d: string; fill: string; stroke?: string; strokeWidth?: number };

export function markShapes(variant: MarkVariant): MarkShape[] {
  const v = MARK_VIEWBOX_SIZE;
  const env = MARK_ENVELOPE;
  return [
    { kind: 'rect', x: 0, y: 0, width: v, height: v, rx: variant === 'mark' ? MARK_TILE_RADIUS : 0, fill: brand.ground },
    { kind: 'rect', x: env.x, y: env.y, width: env.width, height: env.height, rx: env.rx, fill: brand.envelope },
    { kind: 'path', d: MARK_FLAP_D, fill: brand.flap },
    { kind: 'path', d: MARK_LEAF_D, fill: brand.envelope, stroke: brand.envelope, strokeWidth: MARK_LEAF_HALO_WIDTH },
    { kind: 'path', d: MARK_STEM_D, fill: 'none', stroke: brand.leaf, strokeWidth: MARK_STEM_WIDTH },
    { kind: 'path', d: MARK_LEAF_D, fill: brand.leaf },
    { kind: 'path', d: MARK_MIDRIB_D, fill: 'none', stroke: brand.envelope, strokeWidth: MARK_MIDRIB_WIDTH },
  ];
}

export type MarkSvgOptions = {
  /** Output width and height in pixels. */
  size: number;
  /** Scale of the artwork around the view box center (1 = as designed). */
  scale?: number;
};

function open(size: number): string {
  const v = MARK_VIEWBOX_SIZE;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${v} ${v}">`;
}

function openGroup(scale: number): string {
  if (scale === 1) return '<g>';
  const c = MARK_CENTER;
  return `<g transform="translate(${c} ${c}) scale(${scale}) translate(-${c} -${c})">`;
}

function shapeSvg(shape: MarkShape): string {
  if (shape.kind === 'rect') {
    const rx = shape.rx > 0 ? ` rx="${shape.rx}"` : '';
    return `<rect x="${shape.x}" y="${shape.y}" width="${shape.width}" height="${shape.height}"${rx} fill="${shape.fill}"/>`;
  }
  const stroke =
    shape.stroke !== undefined
      ? ` stroke="${shape.stroke}" stroke-width="${shape.strokeWidth ?? 1}" stroke-linecap="round" stroke-linejoin="round"`
      : '';
  return `<path d="${shape.d}" fill="${shape.fill}"${stroke}/>`;
}

/** App icon: envelope on a full-bleed green square (flatten to drop alpha). */
export function buildIconSvg({ size, scale = 1 }: MarkSvgOptions): string {
  const [ground, ...artwork] = markShapes('icon');
  // The ground is never scaled: it must always fill the square.
  return [open(size), shapeSvg(ground), openGroup(scale), ...artwork.map(shapeSvg), '</g>', '</svg>'].join('');
}

/** Rounded green tile with the envelope, on transparent (splash, docs). */
export function buildMarkSvg({ size, scale = 1 }: MarkSvgOptions): string {
  return [open(size), openGroup(scale), ...markShapes('mark').map(shapeSvg), '</g>', '</svg>'].join('');
}

/** Envelope and leaf without the ground, on transparent (Android adaptive foreground). */
export function buildForegroundSvg({ size, scale = 1 }: MarkSvgOptions): string {
  const artwork = markShapes('icon').slice(1);
  return [open(size), openGroup(scale), ...artwork.map(shapeSvg), '</g>', '</svg>'].join('');
}

/**
 * Single-color silhouette (white on transparent) for themed icons, which use alpha only:
 * the envelope with the fold line, the leaf's halo, stem and midrib knocked out by a mask.
 */
export function buildMonochromeSvg({ size, scale = 1 }: MarkSvgOptions): string {
  const v = MARK_VIEWBOX_SIZE;
  const env = MARK_ENVELOPE;
  const gap = MARK_LEAF_HALO_WIDTH;
  return [
    open(size),
    openGroup(scale),
    `<mask id="kuvert-knockout" maskUnits="userSpaceOnUse" x="0" y="0" width="${v}" height="${v}">`,
    `<rect width="${v}" height="${v}" fill="white"/>`,
    `<path d="${MARK_FOLD_D}" fill="none" stroke="black" stroke-width="${gap}" stroke-linecap="round" stroke-linejoin="round"/>`,
    `<path d="${MARK_LEAF_D}" fill="black" stroke="black" stroke-width="${gap * 1.5}" stroke-linejoin="round"/>`,
    `<path d="${MARK_STEM_D}" fill="none" stroke="black" stroke-width="${MARK_STEM_WIDTH}" stroke-linecap="round"/>`,
    `<path d="${MARK_LEAF_D}" fill="white"/>`,
    `<path d="${MARK_MIDRIB_D}" fill="none" stroke="black" stroke-width="${MARK_MIDRIB_WIDTH}" stroke-linecap="round"/>`,
    '</mask>',
    `<rect x="${env.x}" y="${env.y}" width="${env.width}" height="${env.height}" rx="${env.rx}" fill="white" mask="url(#kuvert-knockout)"/>`,
    '</g>',
    '</svg>',
  ].join('');
}
