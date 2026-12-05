// Firebase adapter: Crashlytics only (React Native Firebase v27 modular API). Product analytics
// goes to PostHog (posthog.ts). Loaded ONLY when `extra.firebaseEnabled` is true: without
// GoogleService-Info.plist the native default app does not exist, so @react-native-firebase/* is
// required lazily here and never imported at the top level of any module.
import type { AnalyticsAdapter } from './adapter';

type CrashlyticsModule = typeof import('@react-native-firebase/crashlytics');

/** Throws if the native modules are missing (the caller falls back to another adapter). */
export function createFirebaseAdapter(): AnalyticsAdapter {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const crashlyticsModule = require('@react-native-firebase/crashlytics') as CrashlyticsModule;
  const crashlytics = crashlyticsModule.getCrashlytics();

  return {
    kind: 'firebase',
    // Events are never sent to Firebase (no Firebase Analytics in the app).
    logEvent: () => {},
    setCrashKeys: (keys) => crashlyticsModule.setAttributes(crashlytics, keys),
    log: (message) => {
      crashlyticsModule.log(crashlytics, message);
    },
    recordError: (error, code) => {
      crashlyticsModule.log(crashlytics, `error_code ${code}`);
      crashlyticsModule.recordError(crashlytics, error, error.name);
    },
    // Nothing to do: the native switch is already off before FirebaseApp.configure() unless the
    // consent wrote `true` (plugins/crashlytics-consent-sync.ts also resets 1.0.0's `true` once).
    // Writing `false` here and `true` again after the settings load would leave the next launch
    // without crash reports whenever the app is killed in between. The JS gate (client.ts) still
    // holds everything until the consent is applied.
    disableAtStartup: () => {},
    // setCrashlyticsCollectionEnabled only saves React Native Firebase's preference: it reaches the
    // native SDK at the next launch. Native default is OFF (firebase.json
    // crashlytics_auto_collection_enabled: false + Info.plist FirebaseCrashlyticsCollectionEnabled=false).
    // Without consent, reports kept on the device (crashes while collection was off) are deleted.
    setCollectionEnabled: async (enabled) => {
      await crashlyticsModule.setCrashlyticsCollectionEnabled(crashlytics, enabled);
      if (!enabled) await crashlyticsModule.deleteUnsentReports(crashlytics);
    },
    persistedCollectionEnabled: () => crashlytics.isCrashlyticsCollectionEnabled,
  };
}
