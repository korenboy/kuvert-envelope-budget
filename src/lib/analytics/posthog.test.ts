/// <reference types="node" />
// PostHog adapter with a fake SDK: consent decides when the client exists, and a decline or
// withdrawal opts out, drops the queue and resets.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createAnalyticsClient } from './client.ts';
import { createPosthogAdapter, posthogClientOptions, type PosthogSdk } from './posthog.ts';

const SUPER = { app: 'kuvert', environment: 'production', app_version: '1.0.1', build_number: '7' } as const;

function fakeSdk() {
  const calls: string[] = [];
  let constructed = 0;
  let lastOptions: unknown = null;
  class FakePostHog {
    constructor(_key: string, options: unknown) {
      constructed += 1;
      lastOptions = options;
    }
    optIn() {
      calls.push('optIn');
      return Promise.resolve();
    }
    optOut() {
      calls.push('optOut');
      return Promise.resolve();
    }
    reset() {
      calls.push('reset');
    }
    register(props: Record<string, unknown>) {
      calls.push(`register ${JSON.stringify(props)}`);
      return Promise.resolve();
    }
    capture(name: string, props: Record<string, unknown>) {
      calls.push(`capture ${name} ${JSON.stringify(props)}`);
      return Promise.resolve();
    }
    setPersistedProperty(key: string, value: unknown) {
      calls.push(`persist ${key}=${String(value)}`);
    }
  }
  const sdk = { PostHog: FakePostHog, PostHogPersistedProperty: { Queue: 'queue' } } as unknown as PosthogSdk;
  return { sdk, calls, constructedCount: () => constructed, options: () => lastOptions };
}

test('without consent the SDK is never constructed (no network at all)', async () => {
  const fake = fakeSdk();
  let loads = 0;
  const adapter = createPosthogAdapter({ apiKey: 'test', host: 'https://eu.i.posthog.com', superProperties: SUPER }, () => {
    loads += 1;
    return fake.sdk;
  });
  const client = createAnalyticsClient(adapter);
  client.track({ name: 'app_opened', params: { envelope_count_bucket: '0' } });
  await client.setCollectionEnabled(false); // consent unset / declined at startup
  client.track({ name: 'settings_opened' });
  assert.equal(loads, 0);
  assert.equal(fake.constructedCount(), 0);
  assert.deepEqual(fake.calls, []);
});

test('accept: opt in, register the super properties, then capture sanitized events', async () => {
  const fake = fakeSdk();
  const adapter = createPosthogAdapter({ apiKey: 'test', host: 'https://eu.i.posthog.com', superProperties: SUPER }, () => fake.sdk);
  const client = createAnalyticsClient(adapter);
  await client.setCollectionEnabled(true);
  client.track({ name: 'consent_accepted', params: { source: 'first_launch' } });
  assert.deepEqual(fake.calls, [
    'optIn',
    `register ${JSON.stringify(SUPER)}`,
    'capture consent_accepted {"source":"first_launch"}',
  ]);
  assert.equal(fake.constructedCount(), 1);
  assert.deepEqual(fake.options(), posthogClientOptions('https://eu.i.posthog.com'));
});

test('decline / withdraw: optOut, drop the queued events, reset; nothing captured afterwards', async () => {
  const fake = fakeSdk();
  const adapter = createPosthogAdapter({ apiKey: 'test', host: 'https://eu.i.posthog.com', superProperties: SUPER }, () => fake.sdk);
  const client = createAnalyticsClient(adapter);
  await client.setCollectionEnabled(true);
  fake.calls.length = 0;
  await client.setCollectionEnabled(false);
  client.track({ name: 'settings_opened' });
  assert.deepEqual(fake.calls, ['optOut', 'persist queue=null', 'reset']);
  // Accepting again re-registers the properties that reset() cleared, on the same client.
  fake.calls.length = 0;
  await client.setCollectionEnabled(true);
  assert.deepEqual(fake.calls, ['optIn', `register ${JSON.stringify(SUPER)}`]);
  assert.equal(fake.constructedCount(), 1);
});

test('client options: opted out by default, no replay, autocapture, lifecycle, flags, GeoIP or profiles', () => {
  assert.deepEqual(posthogClientOptions('https://eu.i.posthog.com'), {
    host: 'https://eu.i.posthog.com',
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
  });
});
