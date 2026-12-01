/// <reference types="node" />
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { describe, test } from 'node:test';

import {
  CALL_LINE,
  CRASHLYTICS_STICKY_KEY,
  GDT_QUEUE_FOLDER,
  RESET_MARKER_KEY,
  RNFB_CRASHLYTICS_KEY,
  RNFB_PREFERENCES_SUITE,
  addCrashlyticsConsentSync,
} from './crashlytics-consent-sync.ts';

// Expo SDK 58 scene-based template AppDelegate (what prebuild starts from).
const TEMPLATE = `internal import Expo
import React
import ReactAppDependencyProvider

@main
class AppDelegate: ExpoAppDelegate, ExpoReactNativeFactoryProvider {
  var window: UIWindow?

  var reactNativeDelegate: ExpoReactNativeFactoryDelegate?
  var reactNativeFactory: RCTReactNativeFactory?

  public override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    let delegate = ReactNativeDelegate()
    let factory = ExpoReactNativeFactory(delegate: delegate)
    delegate.dependencyProvider = RCTAppDependencyProvider()

    reactNativeDelegate = delegate
    reactNativeFactory = factory

    // The window is created and React Native is started by \`SceneDelegate\` under the
    // scene-based life cycle (required by the iOS 27 SDK).
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }
}

class ReactNativeDelegate: ExpoReactNativeFactoryDelegate {
}
`;

// React Native Firebase's real AppDelegate transform (the installed version), so an RNFB update
// that moves FirebaseApp.configure() is caught here.
// Not in the package's "exports", so it is required by file path.
const rnfb = createRequire(import.meta.url)(
  join(import.meta.dirname, '..', 'node_modules/@react-native-firebase/app/plugin/build/ios/appDelegate.js'),
) as {
  modifySwiftAppDelegate: (contents: string) => string;
};
const WITH_RNFB = rnfb.modifySwiftAppDelegate(TEMPLATE);

const before = (src: string, a: string, b: string) => {
  const i = src.indexOf(a);
  const j = src.indexOf(b);
  assert.ok(i !== -1, `missing ${a}`);
  assert.ok(j !== -1, `missing ${b}`);
  return i < j;
};

const count = (src: string, needle: string) => src.split(needle).length - 1;

describe('crashlytics consent sync (AppDelegate)', () => {
  test('React Native Firebase still adds FirebaseApp.configure() (the call it must precede)', () => {
    assert.equal(count(WITH_RNFB, 'FirebaseApp.configure()'), 1);
  });

  test('first statement of didFinishLaunching, before FirebaseApp.configure(), in both plugin orders', () => {
    const rnfbFirst = addCrashlyticsConsentSync(WITH_RNFB);
    const oursFirst = rnfb.modifySwiftAppDelegate(addCrashlyticsConsentSync(TEMPLATE));
    for (const out of [rnfbFirst, oursFirst]) {
      assert.ok(before(out, CALL_LINE, 'FirebaseApp.configure()'));
      assert.ok(before(out, CALL_LINE, 'let delegate = ReactNativeDelegate()'), 'before any other launch work');
      assert.ok(before(out, 'didFinishLaunchingWithOptions launchOptions', CALL_LINE));
      assert.equal(count(out, CALL_LINE), 1);
      assert.equal(count(out, 'FirebaseApp.configure()'), 1);
    }
  });

  test('refuses an AppDelegate where FirebaseApp.configure() runs before didFinishLaunching', () => {
    const odd = TEMPLATE.replace('  public override func application(', '  override init() { FirebaseApp.configure() }\n  public override func application(');
    assert.throws(() => addCrashlyticsConsentSync(odd), /runs before/);
  });

  test('idempotent: a second prebuild does not duplicate the call or the helper', () => {
    const once = addCrashlyticsConsentSync(WITH_RNFB);
    assert.equal(addCrashlyticsConsentSync(once), once);
    assert.equal(count(once, 'enum KuvertCrashlyticsConsent'), 1);
  });

  test('fails loudly without an insertion point', () => {
    assert.throws(() => addCrashlyticsConsentSync('class AppDelegate {}\n'), /insertion point/);
    assert.throws(() => addCrashlyticsConsentSync(TEMPLATE.replace('didFinishLaunchingWithOptions launchOptions', 'launchOptions')), /insertion point/);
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
    // GoogleDataTransport queue (Caches/google-sdks-events) emptied without consent, folder kept.
    const noConsent = out.slice(out.indexOf('as? Bool) == true { return }'));
    assert.match(noConsent, new RegExp(`caches\\.appendingPathComponent\\("${GDT_QUEUE_FOLDER}", isDirectory: true\\)`));
    assert.match(noConsent, /contentsOfDirectory\(at: queue[^)]*\)\) \?\? \[\] \{\n\s+try\? files\.removeItem\(at: item\)/);
    assert.doesNotMatch(noConsent, /removeItem\(at: queue\)/);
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

  test('the Firebase adapter does not write the native switch at JS startup', () => {
    const firebaseTs = readFileSync(join(import.meta.dirname, '..', 'src/lib/analytics/firebase.ts'), 'utf8');
    assert.match(firebaseTs, /disableAtStartup: \(\) => \{\},/);
  });
});
