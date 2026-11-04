// Opening the paywall. CONTRACT (lead). Every Pro gate goes through requirePro() so
// pro_feature_blocked and the paywall source are always right.
import { router } from 'expo-router';

import { track, type PaywallSource } from '@/lib/analytics';
import { FEATURE_PAYWALL_SOURCE, type Feature } from '@/lib/entitlements';

/** Opens the paywall modal (route /paywall?source=...). */
export function openPaywall(source: PaywallSource): void {
  router.push({ pathname: '/paywall', params: { source } });
}

/** Logs pro_feature_blocked for the feature and opens the paywall with its source. */
export function requirePro(feature: Feature, source: PaywallSource = FEATURE_PAYWALL_SOURCE[feature]): void {
  track({ name: 'pro_feature_blocked', params: { feature } });
  openPaywall(source);
}
