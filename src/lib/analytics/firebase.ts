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
    // Events, screens and user properties are not sent to Firebase.
    logEvent: () => {},
    logScreenView: () => {},
    setUserProperties: () => {},
    setCrashKeys: (keys) => crashlyticsModule.setAttributes(crashlytics, keys),
    log: (message) => {
      crashlyticsModule.log(crashlytics, message);
    },
    recordError: (error, code) => {
      crashlyticsModule.log(crashlytics, `error_code ${code}`);
      crashlyticsModule.recordError(crashlytics, error, error.name);
    },
    setCollectionEnabled: (enabled) => crashlyticsModule.setCrashlyticsCollectionEnabled(crashlytics, enabled),
    persistedCollectionEnabled: () => crashlytics.isCrashlyticsCollectionEnabled,
  };
}
