// Analytics public API. UI code imports only from '@/lib/analytics', never
// posthog-react-native or @react-native-firebase directly.
//
// Adapters, chosen once when this module loads (none of them sends anything before consent):
// - PostHog (events) when EXPO_PUBLIC_POSTHOG_KEY is set, in release builds, or in development
//   only with EXPO_PUBLIC_POSTHOG_IN_DEV=1. Missing key = no PostHog at all (silent no-op).
// - Firebase Crashlytics (non-fatals, crash keys) when `extra.firebaseEnabled === true`.
// - console mirror in __DEV__ (the way to verify events locally); no-op when nothing else is active.
// Consent gate: nothing is sent until AnalyticsBootstrap applies the persisted consent, and only
// while it is "accepted" (client.ts). In __DEV__ events that are not sent are logged too.
import * as Application from 'expo-application';
import Constants from 'expo-constants';

import {
  combineAdapters,
  createConsoleAdapter,
  createNoopAdapter,
  type AdapterKind,
  type AnalyticsAdapter,
} from './adapter';
import { createAnalyticsClient, type AnalyticsClient, type CollectionState } from './client';
import type { AnalyticsEvent, AppEnvironment, CrashKeys, ScreenName, SuperProperties } from './events.ts';
import { createFirebaseAdapter } from './firebase';
import { createPosthogAdapter, type PosthogSdk } from './posthog';

export type * from './events.ts';
export { ONBOARDING_STEPS, USED_FEATURES } from './events.ts';
export { envelopeCountBucket, isEnvelopesOverThreshold, isHistoryOverThreshold } from './buckets.ts';
export type { CollectionState } from './client';

const isDev = typeof __DEV__ !== 'undefined' && __DEV__;

export const DEFAULT_POSTHOG_HOST = 'https://eu.i.posthog.com';

/** EXPO_PUBLIC_APP_ENV (set per EAS build profile in eas.json); anything else → 'development'. */
export function appEnvironment(): AppEnvironment {
  const env = process.env.EXPO_PUBLIC_APP_ENV;
  return env === 'production' || env === 'preview' ? env : 'development';
}

function superProperties(): SuperProperties {
  return {
    app: 'kuvert',
    environment: appEnvironment(),
    app_version: Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? 'unknown',
    build_number: Application.nativeBuildVersion ?? 'unknown',
  };
}

function selectAdapter(): AnalyticsAdapter {
  const adapters: AnalyticsAdapter[] = [];

  const apiKey = process.env.EXPO_PUBLIC_POSTHOG_KEY;
  const host = process.env.EXPO_PUBLIC_POSTHOG_HOST || DEFAULT_POSTHOG_HOST;
  const sendFromDev = process.env.EXPO_PUBLIC_POSTHOG_IN_DEV === '1';
  if (apiKey && (!isDev || sendFromDev)) {
    adapters.push(
      createPosthogAdapter(
        { apiKey, host, superProperties: superProperties() },
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        () => require('posthog-react-native') as PosthogSdk,
      ),
    );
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

const clientOptions = isDev
  ? {
      onDropped: (name: string, params: unknown, state: CollectionState) =>
        console.log('[analytics] NOT sent (consent not accepted)', name, params, state),
    }
  : {};

let client: AnalyticsClient = createAnalyticsClient(selectAdapter(), clientOptions);
// Adapter startup hook (a no-op for PostHog and Crashlytics since 1.0.1: the native Crashlytics
// switch is already off before FirebaseApp.configure() unless the user accepted, see
// plugins/crashlytics-consent-sync.ts). The JS gate holds every call until the consent is applied.
client.disableNativeAtStartup();

/** Which adapter is primary ('posthog' | 'firebase' | 'console' | 'noop', 'memory' in tests). */
export function analyticsAdapterKind(): AdapterKind {
  return client.adapter.kind;
}

/** Replaces the client's adapter (dev gallery / component tests). Not for production code. */
export function setAnalyticsAdapterForTesting(adapter: AnalyticsAdapter): void {
  client = createAnalyticsClient(adapter, clientOptions);
  client.disableNativeAtStartup();
}

/** Log one typed event (dropped unless consent is accepted; sanitized by schema.ts). Never throws. */
export function track(event: AnalyticsEvent): void {
  client.track(event);
}

/** screen_viewed {screen} (PostHog) + a Crashlytics breadcrumb. Never throws. */
export function trackScreen(name: ScreenName): void {
  client.trackScreen(name);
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
 * Applies the consent: true only for "accepted" (PostHog opt-in, Crashlytics on); false for
 * "unset" / "declined" (PostHog opt-out + reset, Crashlytics off + unsent reports deleted).
 * AnalyticsBootstrap applies the persisted value at startup; useAnalyticsConsent on a change.
 */
export function setCollectionEnabled(enabled: boolean): Promise<void> {
  return client.setCollectionEnabled(enabled);
}

export function collectionState(): CollectionState {
  return client.collectionState();
}

/** Error boundary: if the consent was never applied, a native "off" keeps it off; "on" is never trusted. */
export function resolvePendingCollection(): void {
  client.resolvePendingFromNative();
}
