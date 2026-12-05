/// <reference types="node" />
// Release-critical settings in app.config.ts and eas.json (SPEC §2, §9). Reads the files as
// text/JSON so no Expo code runs under node --test.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';

import { ROOT } from './scan.ts';

const appConfig = readFileSync(join(ROOT, 'app.config.ts'), 'utf8');
const eas = JSON.parse(readFileSync(join(ROOT, 'eas.json'), 'utf8')) as {
  cli?: { appVersionSource?: string };
  build?: Record<string, { autoIncrement?: boolean; env?: Record<string, string>; developmentClient?: boolean }>;
};

const firebaseJson = JSON.parse(readFileSync(join(ROOT, 'firebase.json'), 'utf8')) as {
  'react-native'?: Record<string, unknown>;
};

const has = (pattern: RegExp, what: string) => assert.match(appConfig, pattern, `app.config.ts: ${what}`);

describe('app.config.ts', () => {
  test('bundle ids: production and the Personal Team development variant', () => {
    has(/['"]com\.korenapps\.kuvert['"]/, 'production bundle id com.korenapps.kuvert');
    has(/APP_VARIANT\s*===\s*['"]development['"]/, 'APP_VARIANT=development switch');
    has(/`\$\{PROD_ID\}\.dev`|['"]com\.korenapps\.kuvert\.dev['"]/, 'development bundle id com.korenapps.kuvert.dev');
    has(/bundleIdentifier/, 'ios.bundleIdentifier');
  });

  test('iPhone only, portrait, light, version 1.0.1', () => {
    has(/supportsTablet:\s*false/, 'supportsTablet: false');
    has(/orientation:\s*['"]portrait['"]/, "orientation: 'portrait'");
    has(/userInterfaceStyle:\s*['"]light['"]/, "userInterfaceStyle: 'light'");
    has(/version:\s*['"]1\.0\.1['"]/, "version: '1.0.1'");
  });

  test('export compliance and Face ID usage description', () => {
    has(/ITSAppUsesNonExemptEncryption:\s*false/, 'ITSAppUsesNonExemptEncryption: false');
    has(/faceIDPermission:\s*['"][^'"]{10,}['"]/, 'expo-local-authentication faceIDPermission');
  });

  test('Firebase plugins only when GoogleService-Info.plist exists', () => {
    has(
      /existsSync\([^)]*GOOGLE_SERVICES_PLIST|existsSync\([^)]*GoogleService-Info\.plist|hasFirebaseConfig\s*=\s*plistExists\(GOOGLE_SERVICES_PLIST\)/,
      'plist existence check',
    );
    // The dev plist (bundle .dev) is only ever picked for the development variant.
    has(/isDevelopment\s*&&\s*plistExists\(DEV_GOOGLE_SERVICES_PLIST\)/, 'dev plist only for APP_VARIANT=development');
    has(/hasFirebaseConfig\s*\?\s*\[\s*['"]@react-native-firebase\/app['"]/, 'firebase plugins guarded by hasFirebaseConfig');
    has(/hasFirebaseConfig\s*\?\s*\{\s*googleServicesFile/, 'googleServicesFile guarded by hasFirebaseConfig');
    assert.ok(!/firebase\/analytics/.test(appConfig), 'Firebase Analytics must not return (PostHog is the analytics backend)');
    const outsideGuard = appConfig.replace(/hasFirebaseConfig\s*\?\s*\[[\s\S]*?\]\s*:\s*\[\]/, '');
    assert.ok(!/['"]@react-native-firebase\//.test(outsideGuard), 'a Firebase plugin is listed outside the guard');
  });

  test('Crashlytics starts OFF natively (on only after consent); Firebase Analytics deactivated', () => {
    has(/FirebaseCrashlyticsCollectionEnabled:\s*false/, 'Info.plist FirebaseCrashlyticsCollectionEnabled: false');
    has(/FIREBASE_ANALYTICS_COLLECTION_DEACTIVATED:\s*true/, 'Info.plist FIREBASE_ANALYTICS_COLLECTION_DEACTIVATED: true');
    // React Native Firebase re-applies this value on every launch, before JS runs.
    assert.equal(firebaseJson['react-native']?.crashlytics_auto_collection_enabled, false);
  });

  test('GoogleService-Info plists keep IS_ANALYTICS_ENABLED false', () => {
    for (const file of ['firebase/GoogleService-Info.plist', 'firebase/GoogleService-Info.dev.plist']) {
      if (!existsSync(join(ROOT, file))) continue;
      const plist = readFileSync(join(ROOT, file), 'utf8');
      assert.match(plist, /<key>IS_ANALYTICS_ENABLED<\/key>\s*<false\s*\/?>(<\/false>)?/, `${file}: IS_ANALYTICS_ENABLED`);
    }
  });

  test('privacy manifest declares exactly the 1.0.1 App Privacy types (docs/APP_PRIVACY_1.0.1.md)', () => {
    const block = appConfig.match(/privacyManifests:\s*\{[\s\S]*?NSPrivacyCollectedDataTypes:\s*\[([\s\S]*?)\n\s*\],/);
    assert.ok(block, 'app.config.ts: ios.privacyManifests.NSPrivacyCollectedDataTypes');
    const declared = new Map(
      [...block[1].matchAll(/collectedData\(\s*'NSPrivacyCollectedDataType(\w+)',\s*\[([^\]]*)\]/g)].map((m) => [
        m[1],
        m[2].split(',').map((s) => s.trim()).filter(Boolean).sort(),
      ]),
    );
    assert.deepEqual(
      Object.fromEntries(declared),
      {
        DeviceID: ['ANALYTICS', 'APP_FUNCTIONALITY'],
        ProductInteraction: ['ANALYTICS'],
        CrashData: ['ANALYTICS', 'APP_FUNCTIONALITY'],
        OtherDiagnosticData: ['ANALYTICS', 'APP_FUNCTIONALITY'],
      },
      'manifest data types/purposes differ from the approved 1.0.1 App Privacy answers',
    );
    assert.ok(!/CoarseLocation|PreciseLocation/.test(appConfig), 'no location is collected in 1.0.1');
    has(/NSPrivacyCollectedDataTypeLinked:\s*false/, 'collected data never linked');
    has(/NSPrivacyCollectedDataTypeTracking:\s*false/, 'collected data never used for tracking');
    assert.ok(!/NSPrivacyTracking:\s*true/.test(appConfig), 'NSPrivacyTracking must stay false/absent');
    assert.ok(!/NSPrivacyTrackingDomains:\s*\[\s*['"]/.test(appConfig), 'no tracking domains');
  });

  test('dynamic frameworks for Firebase (expo-build-properties)', () => {
    has(/useFrameworks:\s*['"]dynamic['"]/, "ios.useFrameworks: 'dynamic'");
  });

  test('keeps ...config so `eas init` can set extra.eas.projectId', () => {
    has(/\.\.\.config\b/, 'spreads the incoming config');
  });

  test('every referenced asset exists', () => {
    const assets = [...appConfig.matchAll(/['"](\.\/assets\/[^'"]+)['"]/g)].map((m) => m[1]);
    assert.ok(assets.length >= 4, 'expected icon, splash, favicon and android icons');
    for (const asset of assets) assert.ok(existsSync(join(ROOT, asset)), `${asset} is missing (npm run brand:assets)`);
  });
});

describe('eas.json', () => {
  test('remote app version source with auto-incremented production builds', () => {
    assert.equal(eas.cli?.appVersionSource, 'remote');
    assert.equal(eas.build?.production?.autoIncrement, true);
  });

  test('production builds the production variant, development the dev client', () => {
    assert.notEqual(eas.build?.production?.env?.APP_VARIANT, 'development');
    assert.equal(eas.build?.development?.env?.APP_VARIANT, 'development');
    assert.equal(eas.build?.development?.developmentClient, true);
  });

  test('analytics environment per profile (EXPO_PUBLIC_APP_ENV)', () => {
    assert.equal(eas.build?.development?.env?.EXPO_PUBLIC_APP_ENV, 'development');
    assert.equal(eas.build?.preview?.env?.EXPO_PUBLIC_APP_ENV, 'preview');
    assert.equal(eas.build?.production?.env?.EXPO_PUBLIC_APP_ENV, 'production');
  });

  test('no PostHog key in eas.json (it is an EAS environment variable)', () => {
    assert.ok(!/phc_[A-Za-z0-9]/.test(JSON.stringify(eas)), 'PostHog project key must not be committed');
  });
});
