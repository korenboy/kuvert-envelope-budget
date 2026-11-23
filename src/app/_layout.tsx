// Root layout. Owned by agent B (providers order fixed by the lead, see CLAUDE.md).
import '../global.css';
import '@/lib/i18n';

import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { colors } from '@/constants/theme';
import { useInstallMarker } from '@/hooks/use-install-marker';
import { useScreenTracking } from '@/hooks/use-screen-tracking';
import { useSettings } from '@/hooks/use-settings';
import { breadcrumb } from '@/lib/analytics';
import { AnalyticsBootstrap } from '@/lib/analytics/AnalyticsBootstrap';
import { AppErrorBoundary } from '@/lib/analytics/ErrorBoundary';
import { DataProvider } from '@/lib/data/DataProvider';
import { AppLockGate } from '@/lib/security/AppLockGate';

// Keep the splash up until the settings are loaded and the first route is decided.
void SplashScreen.preventAutoHideAsync().catch(() => {});

const SHEET = { presentation: 'modal', contentStyle: { backgroundColor: colors.surface } } as const;

function RootNavigator() {
  useScreenTracking();
  useInstallMarker();
  const settings = useSettings();
  const router = useRouter();
  const segments = useSegments();
  const segmentsRef = useRef(segments);
  segmentsRef.current = segments;
  const loaded = settings.data !== undefined || settings.error !== null;
  const onboardingCompleted = settings.data?.onboardingCompleted ?? true;
  // Unreadable settings: no consent sheet (and nothing is sent, see AnalyticsBootstrap).
  const consentUnset = settings.data?.analyticsConsent === 'unset';

  // Runs when the settings load and when onboarding_completed / the consent flip (e.g. a choice
  // on the consent sheet, a dev reset), not on every navigation: the onboarding flow moves to
  // the home screen itself when it finishes. The consent sheet comes before onboarding.
  useEffect(() => {
    if (!loaded) return;
    const first = segmentsRef.current[0];
    if (consentUnset) {
      if (first !== 'consent') {
        breadcrumb('redirect:consent');
        router.replace('/consent');
      }
    } else if (!onboardingCompleted && first !== 'onboarding') {
      breadcrumb('redirect:onboarding');
      router.replace('/onboarding');
    } else if (first === 'consent') {
      router.replace('/');
    }
    const timer = setTimeout(() => void SplashScreen.hideAsync().catch(() => {}), 50);
    return () => clearTimeout(timer);
  }, [loaded, onboardingCompleted, consentUnset, router]);

  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="consent" options={{ gestureEnabled: false, animation: 'fade' }} />
        <Stack.Screen name="onboarding" options={{ gestureEnabled: false, animation: 'fade' }} />
        <Stack.Screen name="envelope/[id]" />
        <Stack.Screen name="archived" />
        <Stack.Screen name="currency" options={SHEET} />
        <Stack.Screen name="transaction" options={SHEET} />
        <Stack.Screen name="assign" options={SHEET} />
        <Stack.Screen name="move-money" options={SHEET} />
        <Stack.Screen name="envelope-new" options={SHEET} />
        <Stack.Screen name="envelope-edit" options={SHEET} />
        <Stack.Screen name="envelope-archive" options={SHEET} />
        <Stack.Screen name="dev" />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AppErrorBoundary>
          <DataProvider>
            <AnalyticsBootstrap>
              <AppLockGate>
                <RootNavigator />
              </AppLockGate>
            </AnalyticsBootstrap>
          </DataProvider>
        </AppErrorBoundary>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
