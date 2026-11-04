/**
 * Kuvert design tokens — "paper and ink". CONTRACT (lead).
 * For places that cannot use NativeWind classes (tab bar, status bar, ActivityIndicator,
 * icon colors, SVG). tailwind.config.js mirrors these values; a drift test fails if the
 * two differ. Screens use classes, never raw hex.
 *
 * WCAG AA (checked 2026-11-04): text 14.8:1 on background; textMuted 5.3:1; primary 7.2:1;
 * white on primary 7.7:1; danger 6.1:1; warning 5.1:1; success 4.7:1; placeholder 4.6:1.
 * `accent` (kraft, 2.4:1) is for graphics only, never text. Light mode only in v1.0; tokens
 * are semantic so a dark palette can be added later.
 */
export const colors = {
  primary: '#1F5D4C',
  primaryForeground: '#FFFFFF',
  primarySoft: '#DCEBE5',
  /** Kraft envelope paper. Graphics only (illustrations, fill accents), never text. */
  accent: '#C89B5A',
  accentSoft: '#F3E7D3',
  background: '#FAF7F2',
  surface: '#FFFFFF',
  surfaceMuted: '#F4EFE7',
  border: '#E3DCD0',
  divider: '#EFE9DF',
  track: '#ECE6DB',
  text: '#1E2421',
  textMuted: '#5E6A64',
  placeholder: '#66706B',
  success: '#2E7D4F',
  successSoft: '#DFF0E5',
  danger: '#B3261E',
  dangerSoft: '#F8E1DE',
  warning: '#9A5B00',
  warningSoft: '#F6EAD5',
  /** Scrim behind sheets/modals. */
  overlay: 'rgba(30,36,33,0.4)',
} as const;

export type ColorToken = keyof typeof colors;

/** Brand mark colors (icon, splash, BrandMark). Only brand components and the asset script read these. */
export const brand = {
  ground: '#1F5D4C',
  envelope: '#FAF7F2',
  flap: '#E9DFCC',
  leaf: '#C89B5A',
  ink: '#1E2421',
} as const;

/** Corner radii (also Tailwind's `rounded-sm|md|lg|xl|full`). */
export const radius = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 24,
  full: 999,
} as const;

export type RadiusToken = keyof typeof radius;

/** React Native boxShadow strings; apply with shadowStyle() from @/components/ui. */
export const shadow = {
  card: '0 1px 2px rgba(30,36,33,0.05), 0 6px 20px rgba(30,36,33,0.06)',
  floating: '0 8px 20px rgba(31,93,76,0.30)',
  bar: '0 -1px 0 rgba(30,36,33,0.05), 0 -8px 24px rgba(30,36,33,0.05)',
} as const;

export type ShadowToken = keyof typeof shadow;

export const shadowElevation: Record<ShadowToken, number> = {
  card: 2,
  floating: 6,
  bar: 8,
};

export type TypeVariant = 'display' | 'title' | 'headline' | 'body' | 'callout' | 'caption' | 'micro' | 'amount';

export type FontWeight = '400' | '500' | '600' | '700';

/**
 * Type scale on the system font (SF Pro). Sizes are the base for Dynamic Type: AppText lets
 * the OS scale them (allowFontScaling), so never fix a text container's height.
 * Money amounts use `tabular` (fontVariant tabular-nums).
 */
export const typography: Record<TypeVariant, { fontSize: number; lineHeight: number; fontWeight: FontWeight }> = {
  display: { fontSize: 30, lineHeight: 36, fontWeight: '700' },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '700' },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: '600' },
  body: { fontSize: 17, lineHeight: 22, fontWeight: '400' },
  callout: { fontSize: 16, lineHeight: 21, fontWeight: '500' },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
  micro: { fontSize: 11, lineHeight: 13, fontWeight: '500' },
  /** Big amount field / RTA card. */
  amount: { fontSize: 40, lineHeight: 48, fontWeight: '700' },
};

/** Layout spacing (Tailwind `p-screen`, `p-card`, `p-card-loose`, `gap-section`). */
export const spacing = {
  screen: 20,
  card: 16,
  cardLoose: 18,
  section: 20,
} as const;

export type SpacingToken = keyof typeof spacing;

/** Minimum touch target (pt). */
export const MIN_TOUCH = 44;
