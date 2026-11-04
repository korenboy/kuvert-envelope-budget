// Free vs Pro (SPEC §5). CONTRACT (lead); agent C owns tests and may add helpers.
// Gate everything with hasFeature(); never check a plan name in UI code. Never move a free
// feature behind Pro later.

export type Feature =
  | 'unlimited_envelopes'
  | 'full_history'
  | 'face_id_lock'
  | 'csv_export'
  | 'csv_import'
  | 'recurring'
  | 'widgets';

export const FEATURES: readonly Feature[] = [
  'unlimited_envelopes',
  'full_history',
  'face_id_lock',
  'csv_export',
  'csv_import',
  'recurring',
  'widgets',
];

/** v1.1 features: shown on the paywall as "coming soon". */
export const COMING_SOON_FEATURES: readonly Feature[] = ['csv_import', 'recurring', 'widgets'];

/** Active envelopes on the free plan. */
export const FREE_ENVELOPE_LIMIT = 10;
/** Months back from the current month a free user may open (current + 2 previous). */
export const FREE_HISTORY_MONTHS_BACK = 2;

export type Entitlements = { isPro: boolean };

export function hasFeature(entitlements: Entitlements, feature: Feature): boolean {
  return FEATURES.includes(feature) && entitlements.isPro;
}

/** Can one more active envelope be created given the current active count? */
export function canCreateEnvelope(entitlements: Entitlements, activeCount: number): boolean {
  return hasFeature(entitlements, 'unlimited_envelopes') || activeCount < FREE_ENVELOPE_LIMIT;
}

/** Can a month `monthsBack` months before the current one be opened? (0 = current; future is always allowed.) */
export function canViewMonth(entitlements: Entitlements, monthsBack: number): boolean {
  return monthsBack <= FREE_HISTORY_MONTHS_BACK || hasFeature(entitlements, 'full_history');
}

/** Paywall source to use when a feature is blocked. */
export const FEATURE_PAYWALL_SOURCE = {
  unlimited_envelopes: 'envelope_limit',
  full_history: 'history_limit',
  face_id_lock: 'face_id',
  csv_export: 'csv_export',
  csv_import: 'settings',
  recurring: 'settings',
  widgets: 'settings',
} as const satisfies Record<Feature, string>;
