/**
 * Every icon the app uses, by name. `directional: true` marks icons whose meaning follows the
 * reading direction (back/forward chevrons and arrows): Icon mirrors them in RTL. Kuvert is
 * LTR in v1.0, but the flag keeps a future RTL locale correct.
 *
 * Pure TypeScript (no React Native imports) so the mirroring decision has a node test. The
 * lucide component for each name lives in Icon.tsx, typed against this list.
 */
export const ICON_SPECS = {
  envelopes: { directional: false },
  receipt: { directional: false },
  settings: { directional: false },
  plus: { directional: false },
  minus: { directional: false },
  check: { directional: false },
  'circle-check': { directional: false },
  x: { directional: false },
  trash: { directional: false },
  pencil: { directional: false },
  archive: { directional: false },
  'archive-restore': { directional: false },
  'arrow-left-right': { directional: false },
  'move-up': { directional: false },
  'move-down': { directional: false },
  lock: { directional: false },
  sparkles: { directional: false },
  crown: { directional: false },
  'file-down': { directional: false },
  'shield-check': { directional: false },
  'file-text': { directional: false },
  star: { directional: false },
  'refresh-cw': { directional: false },
  coins: { directional: false },
  info: { directional: false },
  search: { directional: false },
  calendar: { directional: false },
  alert: { directional: false },
  'wand-sparkles': { directional: false },
  target: { directional: false },
  inbox: { directional: false },
  'scan-face': { directional: false },
  code: { directional: false },
  mail: { directional: false },
  wallet: { directional: false },
  'piggy-bank': { directional: false },
  'hand-coins': { directional: false },
  'external-link': { directional: false },
  'chart-bar': { directional: false },
  'chevron-up': { directional: false },
  'chevron-down': { directional: false },
  'chevron-back': { directional: true },
  'chevron-forward': { directional: true },
  'arrow-back': { directional: true },
} as const satisfies Record<string, { directional: boolean }>;

export type IconName = keyof typeof ICON_SPECS;

export const ICON_NAMES = Object.keys(ICON_SPECS) as IconName[];

/** Whether the icon is drawn mirrored (scaleX -1) for this layout direction. */
export function shouldMirrorIcon(name: IconName, direction: 'ltr' | 'rtl'): boolean {
  return direction === 'rtl' && ICON_SPECS[name].directional;
}
