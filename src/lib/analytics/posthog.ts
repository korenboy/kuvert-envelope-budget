// PostHog adapter (posthog-react-native v4). The ONLY file that talks to PostHog; screens and hooks
// use track()/trackScreen() from '@/lib/analytics'. Required lazily from index.ts.
//
// Privacy setup: no session replay, no autocapture (touches/screens), no lifecycle events, no
// identify (anonymous id only), GeoIP lookup off. Only typed events with whitelisted params.
import type { AnalyticsAdapter } from './adapter';
import { SCREEN_EVENT_NAME, appSuperProperties, toPosthogProperties } from './posthog-props';

type PostHogModule = typeof import('posthog-react-native');

/** Throws if the native modules are missing (the caller falls back to another adapter). */
export function createPosthogAdapter(options: { apiKey: string; host: string; isDevelopment: boolean }): AnalyticsAdapter {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { PostHog } = require('posthog-react-native') as PostHogModule;

  const client = new PostHog(options.apiKey, {
    host: options.host,
    persistence: 'file',
    captureAppLifecycleEvents: false,
    enableSessionReplay: false,
    disableGeoip: true,
    preloadFeatureFlags: false,
    defaultOptIn: false,
  });
  // Before any capture: super properties are merged into an event when it is captured.
  void client.register(appSuperProperties(options.isDevelopment));

  return {
    kind: 'posthog',
    logEvent: (name, params) => {
      void client.capture(name, toPosthogProperties(name, params));
    },
    logScreenView: (screenName) => {
      void client.capture(SCREEN_EVENT_NAME, { screen_name: screenName });
    },
    setUserProperties: (properties) => {
      void client.register(properties);
    },
    // Crash keys, breadcrumbs and non-fatals belong to Crashlytics.
    setCrashKeys: () => {},
    log: () => {},
    recordError: () => {},
    setCollectionEnabled: async (enabled) => {
      if (enabled) return client.optIn();
      // Send what was queued while the user had agreed, then stop. Offline flush must not block the switch.
      await client.flush().catch(() => {});
      return client.optOut();
    },
    // Unknown (PostHog loads its state asynchronously, and defaults to opted out): Crashlytics decides.
    persistedCollectionEnabled: () => null,
  };
}
