/// <reference types="node" />
import fs from 'node:fs';
import path from 'node:path';
import type { ConfigContext, ExpoConfig } from 'expo/config';
import { withEntitlementsPlist } from 'expo/config-plugins';

// APP_VARIANT=development → separate bundle id a free Personal Team can sign,
// mock purchases, no entitlements the Personal Team cannot sign.
// Anything else (default) → production.
const isDevelopment = process.env.APP_VARIANT === 'development';

const PROD_ID = 'com.korenapps.kuvert';
const bundleIdentifier = isDevelopment ? `${PROD_ID}.dev` : PROD_ID;

// React Native Firebase needs this file. Without it the Firebase plugins are left
// out so the app still builds, and analytics falls back to the console/no-op adapter.
const GOOGLE_SERVICES_PLIST = './firebase/GoogleService-Info.plist';
const hasFirebaseConfig = fs.existsSync(path.join(__dirname, GOOGLE_SERVICES_PLIST));

// A store build without these cannot sell Pro (the paywall shows "store unavailable") or send
// analytics. Warn loudly in the EAS build log instead of failing, so test builds still work.
if (process.env.EAS_BUILD_PROFILE === 'production') {
  if (!process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY) {
    console.warn('⚠️  EXPO_PUBLIC_REVENUECAT_IOS_KEY is not set: in-app purchases will be unavailable in this build.');
  }
  if (!hasFirebaseConfig) {
    console.warn('⚠️  firebase/GoogleService-Info.plist is missing: this build sends no analytics or crash reports.');
  }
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

type PluginEntry = NonNullable<ExpoConfig['plugins']>[number];

const firebasePlugins: PluginEntry[] = hasFirebaseConfig
  ? [
      '@react-native-firebase/app',
      ['@react-native-firebase/analytics', { ios: { withoutAdIdSupport: true } }],
      '@react-native-firebase/crashlytics',
    ]
  : [];

export default ({ config }: ConfigContext): ExpoConfig => {
  const base: ExpoConfig = {
    ...config,
    name: isDevelopment ? 'Kuvert Dev' : 'Kuvert',
    slug: 'kuvert',
    version: '1.0.0',
    orientation: 'portrait',
    icon: './assets/images/icon.png',
    scheme: isDevelopment ? 'kuvert-dev' : 'kuvert',
    userInterfaceStyle: 'light',
    ios: {
      bundleIdentifier,
      supportsTablet: false,
      ...(hasFirebaseConfig ? { googleServicesFile: GOOGLE_SERVICES_PLIST } : {}),
      infoPlist: {
        ITSAppUsesNonExemptEncryption: false,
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
      'expo-localization',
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
    },
  };
  return isDevelopment ? withoutPersonalTeamIncompatibleEntitlements(base) : base;
};
