// Firebase adapter (React Native Firebase v27 modular API). Loaded ONLY when
// `extra.firebaseEnabled` is true: without GoogleService-Info.plist the native default app does
// not exist, so @react-native-firebase/* is required lazily here and never imported at the top
// level of any module.
import type { AnalyticsAdapter } from './adapter';

type AnalyticsModule = typeof import('@react-native-firebase/analytics');
type CrashlyticsModule = typeof import('@react-native-firebase/crashlytics');

/** Throws if the native modules are missing (the caller falls back to another adapter). */
export function createFirebaseAdapter(): AnalyticsAdapter {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const analyticsModule = require('@react-native-firebase/analytics') as AnalyticsModule;
  const crashlyticsModule = require('@react-native-firebase/crashlytics') as CrashlyticsModule;
  /* eslint-enable @typescript-eslint/no-require-imports */

  const analytics = analyticsModule.getAnalytics();
  const crashlytics = crashlyticsModule.getCrashlytics();

  return {
    kind: 'firebase',
    logEvent: (name, params) => {
      analyticsModule.logEvent(analytics, name, params);
    },
    logScreenView: (screenName) =>
      analyticsModule.logScreenView(analytics, { screen_name: screenName, screen_class: screenName }),
    logPurchase: ({ value, currency, productId }) =>
      analyticsModule.logPurchase(analytics, {
        value,
        currency,
        items: [{ item_id: productId, item_name: 'Kuvert Pro', quantity: 1 }],
      }),
    setUserProperties: (properties) => analyticsModule.setUserProperties(analytics, properties),
    setCrashKeys: (keys) => crashlyticsModule.setAttributes(crashlytics, keys),
    log: (message) => {
      crashlyticsModule.log(crashlytics, message);
    },
    recordError: (error, code) => {
      crashlyticsModule.log(crashlytics, `error_code ${code}`);
      crashlyticsModule.recordError(crashlytics, error, error.name);
    },
    setCollectionEnabled: (enabled) =>
      Promise.all([
        analyticsModule.setAnalyticsCollectionEnabled(analytics, enabled),
        crashlyticsModule.setCrashlyticsCollectionEnabled(crashlytics, enabled),
      ]),
    persistedCollectionEnabled: () => crashlytics.isCrashlyticsCollectionEnabled,
  };
}
