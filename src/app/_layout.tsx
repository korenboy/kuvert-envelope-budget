// Root layout. Owned by agent B (providers order fixed by the lead, see CLAUDE.md).
import '../global.css';
import '@/lib/i18n';

import { Stack } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AnalyticsBootstrap } from '@/lib/analytics/AnalyticsBootstrap';
import { AppErrorBoundary } from '@/lib/analytics/ErrorBoundary';
import { DataProvider } from '@/lib/data/DataProvider';
import { ProProvider } from '@/lib/purchases/ProProvider';
import { AppLockGate } from '@/lib/security/AppLockGate';

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AppErrorBoundary>
          <DataProvider>
            <ProProvider>
              <AnalyticsBootstrap>
                <AppLockGate>
                  <Stack screenOptions={{ headerShown: false }} />
                </AppLockGate>
              </AnalyticsBootstrap>
            </ProProvider>
          </DataProvider>
        </AppErrorBoundary>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
