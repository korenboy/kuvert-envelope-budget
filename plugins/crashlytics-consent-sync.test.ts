/// <reference types="node" />
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';

import {
  CALL_LINE,
  CRASHLYTICS_STICKY_KEY,
  RESET_MARKER_KEY,
  RNFB_CRASHLYTICS_KEY,
  RNFB_PREFERENCES_SUITE,
  addCrashlyticsConsentSync,
} from './crashlytics-consent-sync.ts';

// Expo SDK 58 template AppDelegate, before and after the React Native Firebase plugin ran.
const TEMPLATE = `internal import Expo
import React
import ReactAppDependencyProvider

@main
class AppDelegate: ExpoAppDelegate, ExpoReactNativeFactoryProvider {
  public override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    let delegate = ReactNativeDelegate()
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }
}
`;

const WITH_RNFB = TEMPLATE.replace(
  '    return super.application(',
  `// @generated begin @react-native-firebase/app-didFinishLaunchingWithOptions - expo prebuild (DO NOT MODIFY) sync-10e8520570672fd76b2403b7e1e27f5198a6349a
FirebaseApp.configure()
// @generated end @react-native-firebase/app-didFinishLaunchingWithOptions
    return super.application(`,
);

const before = (src: string, a: string, b: string) => {
  const i = src.indexOf(a);
  const j = src.indexOf(b);
  assert.ok(i !== -1, `missing ${a}`);
  assert.ok(j !== -1, `missing ${b}`);
  return i < j;
};

const count = (src: string, needle: string) => src.split(needle).length - 1;

describe('crashlytics consent sync (AppDelegate)', () => {
  test('runs before FirebaseApp.configure() when React Native Firebase ran first', () => {
    const out = addCrashlyticsConsentSync(WITH_RNFB);
    assert.ok(before(out, CALL_LINE, 'FirebaseApp.configure()'));
    assert.equal(count(out, CALL_LINE), 1);
    assert.equal(count(out, 'FirebaseApp.configure()'), 1);
  });

  test('stays above the line React Native Firebase anchors on when it runs later', () => {
    const out = addCrashlyticsConsentSync(TEMPLATE);
    // RNFB inserts configure() right above `return super.application(...)`, i.e. below our call.
    assert.ok(before(out, CALL_LINE, 'return super.application('));
    const rnfbLater = out.replace('    return super.application(', 'FirebaseApp.configure()\n    return super.application(');
    assert.ok(before(rnfbLater, CALL_LINE, 'FirebaseApp.configure()'));
  });

  test('idempotent: a second prebuild does not duplicate the call or the helper', () => {
    const once = addCrashlyticsConsentSync(WITH_RNFB);
    assert.equal(addCrashlyticsConsentSync(once), once);
    assert.equal(count(once, 'enum KuvertCrashlyticsConsent'), 1);
  });

  test('fails loudly without an insertion point', () => {
    assert.throws(() => addCrashlyticsConsentSync('class AppDelegate {}\n'), /insertion point/);
  });

  test('helper: one-time reset of the 1.0.0 preference, sticky copy removed without consent', () => {
    const out = addCrashlyticsConsentSync(WITH_RNFB);
    assert.match(out, new RegExp(`UserDefaults\\(suiteName: "${RNFB_PREFERENCES_SUITE.replace(/\./g, '\\.')}"\\)`));
    assert.match(out, new RegExp(`if !standard\\.bool\\(forKey: "${RESET_MARKER_KEY}"\\)`));
    assert.match(out, new RegExp(`rnfb\\?\\.set\\(false, forKey: "${RNFB_CRASHLYTICS_KEY}"\\)`));
    // Only an explicit `true` (written by the JS consent after "Allow") keeps the sticky copy.
    assert.match(out, new RegExp(`\\(rnfb\\?\\.object\\(forKey: "${RNFB_CRASHLYTICS_KEY}"\\) as\\? Bool\\) == true \\{ return \\}`));
    assert.match(out, /com\.crashlytics\/CLSUserDefaults\.plist/);
    assert.match(out, new RegExp(`updated\\.removeValue\\(forKey: "${CRASHLYTICS_STICKY_KEY.replace(/\./g, '\\.')}"\\)`));
    // Launch-path code must never crash the app.
    const helper = out.slice(out.indexOf('enum KuvertCrashlyticsConsent'));
    assert.doesNotMatch(helper, /[A-Za-z)\]]!(?!=)|\btry!|fatalError/);
  });

  test('app.config.ts applies the sync whenever Firebase is configured', () => {
    const appConfig = readFileSync(join(import.meta.dirname, '..', 'app.config.ts'), 'utf8');
    assert.match(appConfig, /import \{ addCrashlyticsConsentSync \} from '\.\/plugins\/crashlytics-consent-sync\.ts'/);
    assert.match(appConfig, /hasFirebaseConfig \? withCrashlyticsConsentSync\(base\) : base/);
  });

  test('firebase.json and Info.plist defaults stay OFF (the values the sync falls back to)', () => {
    const firebaseJson = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'firebase.json'), 'utf8')) as {
      'react-native': Record<string, unknown>;
    };
    assert.equal(firebaseJson['react-native'][RNFB_CRASHLYTICS_KEY], false);
    const appConfig = readFileSync(join(import.meta.dirname, '..', 'app.config.ts'), 'utf8');
    assert.match(appConfig, /FirebaseCrashlyticsCollectionEnabled:\s*false/);
  });
});
