// Analytics public API. UI code imports only from '@/lib/analytics', never
// posthog-react-native or @react-native-firebase directly.
//
// Adapters, chosen once when this module loads:
// - PostHog (events, screens, user properties) when EXPO_PUBLIC_POSTHOG_KEY is set, in release
//   builds, or in development only with EXPO_PUBLIC_POSTHOG_IN_DEV=1 (keeps dev data out of prod).
// - Firebase Crashlytics (non-fatals, crash keys) when `extra.firebaseEnabled === true`.
// - console mirror in __DEV__ (the way to verify events locally); no-op when nothing else is active.
// Nothing is sent until AnalyticsBootstrap applies the persisted opt-out (setCollectionEnabled);
// calls before that are buffered.
import Constants from 'expo-constants';

import {
  combineAdapters,
  createConsoleAdapter,
  createNoopAdapter,
  type AdapterKind,
  type AnalyticsAdapter,
} from './adapter';
import { createAnalyticsClient, type AnalyticsClient, type CollectionState } from './client';
import type { AnalyticsEvent, CrashKeys, ScreenName, UserProperties } from './events.ts';
import { createFirebaseAdapter } from './firebase';
import { createPosthogAdapter } from './posthog';

export type * from './events.ts';
export { EVENT_NAMES, ONBOARDING_STEPS, USED_FEATURES } from './events.ts';
export {
  amountBucket,
  amountBucketFromMinor,
  envelopeCountBucket,
  isEnvelopesOverThreshold,
  isHistoryOverThreshold,
  rowsBucket,
} from './buckets.ts';
export type { CollectionState } from './client';

const isDev = typeof __DEV__ !== 'undefined' && __DEV__;

function appVariantIsDevelopment(): boolean {
  const extra = Constants.expoConfig?.extra as { appVariant?: unknown } | undefined;
  return extra?.appVariant === 'development';
}

function selectAdapter(): AnalyticsAdapter {
  const adapters: AnalyticsAdapter[] = [];

  const apiKey = process.env.EXPO_PUBLIC_POSTHOG_KEY;
  const host = process.env.EXPO_PUBLIC_POSTHOG_HOST || 'https://eu.i.posthog.com';
  const sendFromDev = process.env.EXPO_PUBLIC_POSTHOG_IN_DEV === '1';
  if (apiKey && (!isDev || sendFromDev)) {
    try {
      adapters.push(createPosthogAdapter({ apiKey, host, isDevelopment: isDev || appVariantIsDevelopment() }));
    } catch (e) {
      if (isDev) console.warn('[analytics] PostHog unavailable', e);
    }
  }

  const extra = Constants.expoConfig?.extra as { firebaseEnabled?: unknown } | undefined;
  if (extra?.firebaseEnabled === true) {
    try {
      adapters.push(createFirebaseAdapter());
    } catch (e) {
      if (isDev) console.warn('[analytics] Firebase Crashlytics unavailable', e);
    }
  }

  if (isDev) adapters.push(createConsoleAdapter());
  if (adapters.length === 0) return createNoopAdapter();
  const [primary, ...others] = adapters;
  return others.length === 0 ? primary : combineAdapters(primary, ...others);
}

let client: AnalyticsClient = createAnalyticsClient(selectAdapter());

/** Which adapter is primary ('posthog' | 'firebase' | 'console' | 'noop', 'memory' in tests). */
export function analyticsAdapterKind(): AdapterKind {
  return client.adapter.kind;
}

/** Replaces the client's adapter (dev gallery / component tests). Not for production code. */
export function setAnalyticsAdapterForTesting(adapter: AnalyticsAdapter): void {
  client = createAnalyticsClient(adapter);
}

/** Log one typed event. Never throws. Booleans are sent as 'true' / 'false'. */
export function track(event: AnalyticsEvent): void {
  client.track(event);
}

/** screen_viewed {screen_name} (PostHog) + a Crashlytics breadcrumb. Never throws. */
export function trackScreen(name: ScreenName): void {
  client.trackScreen(name);
}

/** User properties (ANALYTICS §4). */
export function setUserProperties(props: Partial<UserProperties>): void {
  client.setUserProperties(props);
}

/** Crashlytics custom keys (app_variant, envelope_count_bucket, locale). */
export function setCrashKeys(keys: Partial<CrashKeys>): void {
  client.setCrashKeys(keys);
}

/** Crashlytics breadcrumb (no user data). */
export function breadcrumb(message: string): void {
  client.breadcrumb(message);
}

/** Non-fatal error with a typed code (Crashlytics recordError). Never throws. */
export function recordError(error: unknown, code: string): void {
  client.recordError(error, code);
}

/**
 * Turns analytics + crash collection on/off (native SDKs + the JS gate). Call with the persisted
 * value at startup before the first event (AnalyticsBootstrap does). When turning off, the caller
 * logs settings_change {setting:'analytics', value:'off'} FIRST (useAnalyticsConsent does).
 */
export function setCollectionEnabled(enabled: boolean): Promise<void> {
  return client.setCollectionEnabled(enabled);
}

export function collectionState(): CollectionState {
  return client.collectionState();
}

/** Error boundary: if the setting was never applied, use the native SDK's persisted switch. */
export function resolvePendingCollection(): void {
  client.resolvePendingFromNative();
}
