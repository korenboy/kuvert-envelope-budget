// Writes the brand SVG sources to assets/brand (plus the site logo to site/) and renders the app
// icon, splash, favicon and Android adaptive icon PNGs to assets/images. Run with
// `npm run brand:assets` after changing src/lib/brand/svg.ts or the `brand` colors in
// src/constants/theme.ts. Never edit the generated files by hand.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

import { brand } from '../src/constants/theme.ts';
import {
  buildForegroundSvg,
  buildIconSvg,
  buildMarkSvg,
  buildMonochromeSvg,
} from '../src/lib/brand/svg.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const brandDir = join(root, 'assets', 'brand');
const imagesDir = join(root, 'assets', 'images');
const siteDir = join(root, 'site');

// Android adaptive icons: 108dp canvas, only the centered 66dp circle is guaranteed visible.
// The envelope's diagonal is ~80 of 100 units, so 0.72 keeps its corners inside that circle.
const ADAPTIVE_SCALE = 0.72;

type Target = {
  file: string;
  svg: string;
  /** Opaque output: flatten onto the ground and drop the alpha channel (App Store requirement). */
  opaque?: boolean;
};

const sources: { dir: string; file: string; svg: string }[] = [
  { dir: brandDir, file: 'kuvert-mark.svg', svg: buildMarkSvg({ size: 1024 }) },
  { dir: brandDir, file: 'kuvert-icon.svg', svg: buildIconSvg({ size: 1024 }) },
  { dir: brandDir, file: 'kuvert-monochrome.svg', svg: buildMonochromeSvg({ size: 1024 }) },
  // Logo and favicon of the privacy/support site (same origin, no external requests).
  { dir: siteDir, file: 'kuvert-mark.svg', svg: buildMarkSvg({ size: 112 }) },
];

const targets: Target[] = [
  { file: 'icon.png', svg: buildIconSvg({ size: 1024 }), opaque: true },
  { file: 'splash-icon.png', svg: buildMarkSvg({ size: 512 }) },
  { file: 'favicon.png', svg: buildIconSvg({ size: 48 }), opaque: true },
  { file: 'android-icon-foreground.png', svg: buildForegroundSvg({ size: 432, scale: ADAPTIVE_SCALE }) },
  { file: 'android-icon-monochrome.png', svg: buildMonochromeSvg({ size: 432, scale: ADAPTIVE_SCALE }) },
];

mkdirSync(brandDir, { recursive: true });
mkdirSync(imagesDir, { recursive: true });

for (const source of sources) {
  writeFileSync(join(source.dir, source.file), `${source.svg}\n`);
  console.log(`wrote ${join(source.dir, source.file).slice(root.length + 1)}`);
}

for (const target of targets) {
  // The SVGs carry their pixel size in width/height; density 72 renders 1 unit = 1 px.
  let image = sharp(Buffer.from(target.svg), { density: 72 });
  if (target.opaque) image = image.flatten({ background: brand.ground }).removeAlpha();
  const out = join(imagesDir, target.file);
  await image.png({ compressionLevel: 9 }).toFile(out);
  const meta = await sharp(out).metadata();
  if (target.opaque && meta.hasAlpha) {
    throw new Error(`${target.file} must not have an alpha channel`);
  }
  console.log(`wrote assets/images/${target.file} (${meta.width}x${meta.height}, alpha: ${meta.hasAlpha})`);
}
