// PostHog adapter (posthog-react-native v4). The ONLY file that talks to PostHog; screens and hooks
// use track()/trackScreen() from '@/lib/analytics'. index.ts passes the SDK loader (a lazy
// require), so the SDK is never loaded at import time and this file is node-testable with a fake.
//
// Consent: the PostHog client is created on the first setCollectionEnabled(true), i.e. only after
// the user tapped "Allow" (now or on an earlier launch). Without consent the SDK is never
// constructed, so it makes no network request at all (no remote config, no flags, no events).
//
// Privacy setup: opted out by default, no session replay (no replay plugin installed either), no
// autocapture (no PostHogProvider, so no touch or screen capture), no app lifecycle events, no
// feature flags or surveys, no person profiles and never identify() (random anonymous id only),
// GeoIP lookup off, no exception autocapture. Only events sanitized by schema.ts reach capture().
import type { PostHog, PostHogOptions } from 'posthog-react-native';

import type { AnalyticsAdapter } from './adapter.ts';
import type { SuperProperties } from './events.ts';

type QueueKey = Parameters<PostHog['setPersistedProperty']>[0];

/** The parts of posthog-react-native this adapter uses. */
export type PosthogSdk = {
  PostHog: new (apiKey: string, options: PostHogOptions) => PostHog;
  PostHogPersistedProperty: { Queue: QueueKey };
};

export type PosthogAdapterOptions = {
  apiKey: string;
  host: string;
  superProperties: SuperProperties;
};

/** Client options: the privacy setup above (a test pins every value). */
export function posthogClientOptions(host: string): PostHogOptions {
  return {
    host,
    persistence: 'file',
    defaultOptIn: false,
    captureAppLifecycleEvents: false,
    enableSessionReplay: false,
    disableGeoip: true,
    personProfiles: 'never',
    preloadFeatureFlags: false,
    disableRemoteFeatureFlags: true,
    sendFeatureFlagEvent: false,
    disableSurveys: true,
    setDefaultPersonProperties: false,
    errorTracking: { autocapture: false },
  };
}

export function createPosthogAdapter(options: PosthogAdapterOptions, loadSdk: () => PosthogSdk): AnalyticsAdapter {
  let sdk: PosthogSdk | null = null;
  let client: PostHog | null = null;

  const ensureClient = (): PostHog => {
    if (client !== null) return client;
    sdk = loadSdk();
    client = new sdk.PostHog(options.apiKey, posthogClientOptions(options.host));
    return client;
  };

  return {
    kind: 'posthog',
    // The analytics client only calls this while consent is accepted, so the client exists.
    logEvent: (name, params) => {
      void client?.capture(name, params);
    },
    // Crash keys, breadcrumbs and non-fatals belong to Crashlytics.
    setCrashKeys: () => {},
    log: () => {},
    recordError: () => {},
    setCollectionEnabled: async (enabled) => {
      if (enabled) {
        const c = ensureClient();
        await c.optIn();
        // Again after every opt-in: reset() on a withdrawal clears registered properties.
        await c.register(options.superProperties);
        return;
      }
      // Not created this run = not opted in this run; an earlier opt-in was already undone by
      // optOut + reset when the user declined.
      if (client === null || sdk === null) return;
      // Opt out (no new capture), drop events still queued on the device (reset() keeps the queue
      // and a later flush would send it), then forget the anonymous id and properties.
      await client.optOut();
      client.setPersistedProperty(sdk.PostHogPersistedProperty.Queue, null);
      client.reset();
    },
    disableAtStartup: () => {},
    // Unknown here: Crashlytics' native switch decides.
    persistedCollectionEnabled: () => null,
  };
}
