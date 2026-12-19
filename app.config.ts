/// <reference types="node" />
import fs from 'node:fs';
import path from 'node:path';
import type { ConfigContext, ExpoConfig } from 'expo/config';
import { withAppDelegate, withEntitlementsPlist } from 'expo/config-plugins';

import { SUPPORTED_LANGUAGES } from './src/lib/i18n/languages.ts';
import { addCrashlyticsConsentSync } from './plugins/crashlytics-consent-sync.ts';

// APP_VARIANT=development → separate bundle id a free Personal Team can sign,
// no entitlements the Personal Team cannot sign.
// Anything else (default) → production.
const isDevelopment = process.env.APP_VARIANT === 'development';

const PROD_ID = 'com.korenapps.kuvert';
const bundleIdentifier = isDevelopment ? `${PROD_ID}.dev` : PROD_ID;

// React Native Firebase (Crashlytics only; product analytics is PostHog) needs this file. Without it
// the Firebase plugins are left out so the app still builds, and crash reporting is off.
// The development variant (bundle `.dev`) has its own Firebase iOS app, so dev/simulator events
// never mix with production data; it falls back to the production file if the dev one is missing.
// The real files are git-ignored. EAS provides them as file environment variables
// (GOOGLE_SERVICES_PLIST / GOOGLE_SERVICES_PLIST_DEV hold the path of the uploaded file);
// locally they are read from ./firebase/. See firebase/README.md.
const PROD_GOOGLE_SERVICES_PLIST = process.env.GOOGLE_SERVICES_PLIST || './firebase/GoogleService-Info.plist';
const DEV_GOOGLE_SERVICES_PLIST = process.env.GOOGLE_SERVICES_PLIST_DEV || './firebase/GoogleService-Info.dev.plist';
const plistExists = (file: string) => fs.existsSync(path.resolve(__dirname, file));
const GOOGLE_SERVICES_PLIST =
  isDevelopment && plistExists(DEV_GOOGLE_SERVICES_PLIST) ? DEV_GOOGLE_SERVICES_PLIST : PROD_GOOGLE_SERVICES_PLIST;
const hasFirebaseConfig = plistExists(GOOGLE_SERVICES_PLIST);

// A store build without this sends no analytics or crash reports. Warn loudly in the EAS build
// log instead of failing, so test builds still work.
if (process.env.EAS_BUILD_PROFILE === 'production' && !hasFirebaseConfig) {
  console.warn('⚠️  firebase/GoogleService-Info.plist is missing: this build sends no analytics or crash reports.');
}

if (process.env.EAS_BUILD_PROFILE === 'production' && !process.env.EXPO_PUBLIC_POSTHOG_KEY) {
  console.warn('⚠️  EXPO_PUBLIC_POSTHOG_KEY is not set: this build sends no usage analytics (set it as an EAS env variable).');
}

const BACKGROUND = '#FAF7F2';

// Capabilities a free Personal Team cannot sign.
const UNSUPPORTED_ENTITLEMENTS = [
  'aps-environment',
  'com.apple.developer.applesignin',
  'com.apple.developer.associated-domains',
  'com.apple.security.application-groups',
  'com.apple.developer.icloud-container-identifiers',
  'com.apple.developer.icloud-services',
  'com.apple.developer.ubiquity-kvstore-identifier',
  'com.apple.developer.ubiquity-container-identifiers',
  'com.apple.developer.in-app-payments',
  'com.apple.developer.healthkit',
  'com.apple.developer.networking.wifi-info',
  'com.apple.developer.usernotifications.time-sensitive',
];

const withoutPersonalTeamIncompatibleEntitlements = (config: ExpoConfig): ExpoConfig =>
  withEntitlementsPlist(config, (cfg) => {
    for (const key of UNSUPPORTED_ENTITLEMENTS) {
      delete cfg.modResults[key];
    }
    return cfg;
  });

// Crashlytics stays off until "Allow", also right after updating from 1.0.0: resets the native
// switches React Native Firebase reads inside FirebaseApp.configure() (plugins/crashlytics-consent-sync.ts).
const withCrashlyticsConsentSync = (config: ExpoConfig): ExpoConfig =>
  withAppDelegate(config, (cfg) => {
    if (cfg.modResults.language !== 'swift') {
      throw new Error('crashlytics-consent-sync expects a Swift AppDelegate');
    }
    cfg.modResults.contents = addCrashlyticsConsentSync(cfg.modResults.contents);
    return cfg;
  });

type PluginEntry = NonNullable<ExpoConfig['plugins']>[number];

const firebasePlugins: PluginEntry[] = hasFirebaseConfig
  ? [
      '@react-native-firebase/app',
      '@react-native-firebase/crashlytics',
    ]
  : [];

const ANALYTICS = 'NSPrivacyCollectedDataTypePurposeAnalytics';
const APP_FUNCTIONALITY = 'NSPrivacyCollectedDataTypePurposeAppFunctionality';

const collectedData = (type: string, purposes: string[]) => ({
  NSPrivacyCollectedDataType: type,
  NSPrivacyCollectedDataTypeLinked: false,
  NSPrivacyCollectedDataTypeTracking: false,
  NSPrivacyCollectedDataTypePurposes: purposes,
});

export default ({ config }: ConfigContext): ExpoConfig => {
  const base: ExpoConfig = {
    ...config,
    name: isDevelopment ? 'Kuvert Dev' : 'Kuvert',
    slug: 'kuvert',
    version: '1.0.1',
    orientation: 'portrait',
    icon: './assets/images/icon.png',
    scheme: isDevelopment ? 'kuvert-dev' : 'kuvert',
    userInterfaceStyle: 'light',
    // Localized Info.plist strings (Face ID text): one file per language in ./locales, written to InfoPlist.strings.
    // English is the Info.plist default (plugin option above). Add a file with every new language (docs/I18N.md).
    locales: Object.fromEntries(
      SUPPORTED_LANGUAGES.filter((language) => language !== 'en').map((language) => [language, `./locales/${language}.json`]),
    ),
    ios: {
      bundleIdentifier,
      supportsTablet: false,
      ...(hasFirebaseConfig ? { googleServicesFile: GOOGLE_SERVICES_PLIST } : {}),
      infoPlist: {
        ITSAppUsesNonExemptEncryption: false,
        // Crash reports only after the user taps "Allow" (consent sheet / Settings): Crashlytics
        // starts OFF on every launch (also firebase.json crashlytics_auto_collection_enabled,
        // which React Native Firebase applies at startup) and JS turns it on for "accepted".
        FirebaseCrashlyticsCollectionEnabled: false,
        // Firebase Analytics is not in the app; this keeps it off should a pod ever bring it in.
        FIREBASE_ANALYTICS_COLLECTION_DEACTIVATED: true,
      },
      // Mirrors docs/APP_PRIVACY_1.0.1.md (App Store Connect label for 1.0.1): four types, never
      // linked, no tracking. No location: PostHog GeoIP is off and Firebase Analytics is not linked.
      privacyManifests: {
        NSPrivacyCollectedDataTypes: [
          collectedData('NSPrivacyCollectedDataTypeDeviceID', [ANALYTICS, APP_FUNCTIONALITY]),
          collectedData('NSPrivacyCollectedDataTypeProductInteraction', [ANALYTICS]),
          collectedData('NSPrivacyCollectedDataTypeCrashData', [APP_FUNCTIONALITY, ANALYTICS]),
          collectedData('NSPrivacyCollectedDataTypeOtherDiagnosticData', [
            APP_FUNCTIONALITY,
            ANALYTICS,
          ]),
        ],
      },
    },
    android: {
      package: bundleIdentifier,
      adaptiveIcon: {
        backgroundColor: '#1F5D4C',
        foregroundImage: './assets/images/android-icon-foreground.png',
        monochromeImage: './assets/images/android-icon-monochrome.png',
      },
      predictiveBackGestureEnabled: false,
    },
    web: {
      output: 'static',
      favicon: './assets/images/favicon.png',
      bundler: 'metro',
    },
    plugins: [
      'expo-router',
      [
        'expo-splash-screen',
        {
          backgroundColor: BACKGROUND,
          image: './assets/images/splash-icon.png',
          imageWidth: 160,
          resizeMode: 'contain',
        },
      ],
      'expo-sqlite',
      // CFBundleLocalizations / Android resource locales follow the app languages (one list: src/lib/i18n/languages.ts).
      ['expo-localization', { supportedLocales: [...SUPPORTED_LANGUAGES] }],
      [
        'expo-local-authentication',
        { faceIDPermission: 'Kuvert uses Face ID to lock your budget.' },
      ],
      'expo-sharing',
      [
        'expo-build-properties',
        {
          // Firebase Apple SDK 13+ is SPM-only and requires dynamic frameworks
          // (rnfirebase.io → iOS SPM Support). React Native Firebase is autolinked
          // even without the plist, so this applies to every build.
          ios: { useFrameworks: 'dynamic' },
        },
      ],
      ...firebasePlugins,
    ],
    experiments: {
      typedRoutes: true,
      reactCompiler: true,
    },
    extra: {
      ...config.extra,
      appVariant: isDevelopment ? 'development' : 'production',
      firebaseEnabled: hasFirebaseConfig,
      eas: {
        ...(config.extra?.eas as Record<string, unknown> | undefined),
        projectId: '07176a44-bb7b-4704-897c-82cf69ec46b9',
      },
    },
  };
  const withConsent = hasFirebaseConfig ? withCrashlyticsConsentSync(base) : base;
  return isDevelopment ? withoutPersonalTeamIncompatibleEntitlements(withConsent) : withConsent;
};
