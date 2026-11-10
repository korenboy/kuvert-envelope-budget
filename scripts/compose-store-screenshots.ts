// Composes the App Store marketing screenshots (6.9" iPhone, 1320×2868 portrait) from raw
// simulator captures in store/screenshots/raw/ (iPhone 17 Pro Max, `xcrun simctl io booted
// screenshot`). Headline + subline per store/metadata-en-US.md → store/screenshots/<n>-<slug>.png.
// Run: node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/compose-store-screenshots.ts
import path from 'node:path';

import sharp from 'sharp';

const ROOT = path.join(import.meta.dirname, '..');
const RAW = path.join(ROOT, 'store/screenshots/raw');
const OUT = path.join(ROOT, 'store/screenshots');

const WIDTH = 1320;
const HEIGHT = 2868;
// Brand tokens (src/constants/theme.ts).
const PRIMARY = '#1F5D4C';
const PRIMARY_SOFT = '#DCEBE5';
const INK = '#1E2421';
const FONT = "'SF Pro Display', -apple-system, 'Helvetica Neue', Helvetica, Arial, sans-serif";

type Shot = { file: string; headline: string; subline: string };

// Order, headlines and sublines from store/metadata-en-US.md → Screenshots.
const SHOTS: readonly Shot[] = [
  { file: '1-home', headline: 'Give every dollar a job', subline: 'Envelope budgeting, made simple' },
  { file: '2-assign', headline: 'Stuff your envelopes', subline: 'Split your money in seconds' },
  { file: '3-add-transaction', headline: 'Log spending in 3 taps', subline: 'Always know what’s left' },
  { file: '4-privacy', headline: 'No bank login. Ever.', subline: 'Your data stays on your iPhone' },
  { file: '5-envelope-detail', headline: 'Leftovers roll over', subline: 'Sinking funds grow on their own' },
  { file: '6-paywall', headline: 'Pay once. Own it forever.', subline: 'No subscription' },
];

const escapeXml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Device frame: screenshot scaled into a dark bezel with rounded corners.
const SCREEN_W = 1040;
const SCREEN_H = Math.round((SCREEN_W * 2868) / 1320);
const BEZEL = 18;
const FRAME_W = SCREEN_W + BEZEL * 2;
const FRAME_H = SCREEN_H + BEZEL * 2;
const FRAME_X = Math.round((WIDTH - FRAME_W) / 2);
const FRAME_Y = 500;
const SCREEN_RADIUS = 118;

function textLayer(shot: Shot): Buffer {
  const svg = `<svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
  <rect width="100%" height="100%" fill="${PRIMARY}"/>
  <text x="50%" y="250" text-anchor="middle" font-family="${FONT}" font-size="96" font-weight="700" fill="#FFFFFF">${escapeXml(shot.headline)}</text>
  <text x="50%" y="360" text-anchor="middle" font-family="${FONT}" font-size="56" font-weight="500" fill="${PRIMARY_SOFT}">${escapeXml(shot.subline)}</text>
  <rect x="${FRAME_X}" y="${FRAME_Y + 24}" width="${FRAME_W}" height="${FRAME_H}" rx="${SCREEN_RADIUS + BEZEL}" fill="#000000" fill-opacity="0.28"/>
  <rect x="${FRAME_X}" y="${FRAME_Y}" width="${FRAME_W}" height="${FRAME_H}" rx="${SCREEN_RADIUS + BEZEL}" fill="${INK}"/>
</svg>`;
  return Buffer.from(svg);
}

async function screen(file: string): Promise<Buffer> {
  const mask = Buffer.from(
    `<svg width="${SCREEN_W}" height="${SCREEN_H}"><rect width="${SCREEN_W}" height="${SCREEN_H}" rx="${SCREEN_RADIUS}" fill="#fff"/></svg>`,
  );
  return sharp(path.join(RAW, `${file}.png`))
    .resize(SCREEN_W, SCREEN_H)
    .composite([{ input: mask, blend: 'dest-in' }])
    .png()
    .toBuffer();
}

async function main(): Promise<void> {
  for (const shot of SHOTS) {
    const out = path.join(OUT, `${shot.file}.png`);
    await sharp(textLayer(shot))
      .composite([{ input: await screen(shot.file), left: FRAME_X + BEZEL, top: FRAME_Y + BEZEL }])
      .flatten({ background: PRIMARY })
      .removeAlpha()
      .png()
      .toFile(out);
    const meta = await sharp(out).metadata();
    console.log(`${path.relative(ROOT, out)} ${meta.width}×${meta.height} alpha=${meta.hasAlpha}`);
  }
}

await main();
