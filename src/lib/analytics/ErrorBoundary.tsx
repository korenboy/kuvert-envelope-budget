// Root error boundary: recordError + a friendly screen with "Try again" (screen `error_screen`).
// It sits outside DataProvider, so it cannot read the analytics opt-out: if the app crashes
// before the setting was applied, the native SDK's persisted switch decides (resolvePendingCollection).
import { Component, type ErrorInfo, type ReactNode } from 'react';
import * as SplashScreen from 'expo-splash-screen';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandMark } from '@/components/brand';
import { AppText, Button, ScreenNameProvider } from '@/components/ui';
import { useT } from '@/hooks/use-t';

import { breadcrumb, recordError, resolvePendingCollection, track, trackScreen } from './index';

type Props = { children: ReactNode };
type State = { failed: boolean };

export class AppErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // The splash is normally hidden by RootNavigator, which never mounts when a provider above it
    // throws (e.g. SQLite cannot open): hide it here so the error screen is visible.
    void SplashScreen.hideAsync().catch(() => {});
    resolvePendingCollection();
    if (info.componentStack) breadcrumb(`render error in ${firstComponent(info.componentStack)}`);
    recordError(error, 'render_error');
    trackScreen('error_screen');
    track({ name: 'error_shown', params: { code: 'unknown', screen_name: 'error_screen' } });
  }

  private retry = () => {
    breadcrumb('error boundary retry');
    this.setState({ failed: false });
  };

  render() {
    return this.state.failed ? <ErrorScreen onRetry={this.retry} /> : this.props.children;
  }
}

/** Name of the component that threw (first line of the component stack), never props/data. */
function firstComponent(componentStack: string): string {
  const match = /^\s*(?:in |at )?([A-Za-z0-9_$.]+)/m.exec(componentStack.trim());
  return match?.[1] ?? 'unknown';
}

function ErrorScreen({ onRetry }: { onRetry: () => void }) {
  const t = useT();
  return (
    <ScreenNameProvider name="error_screen">
      <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
        <View className="flex-1 items-center justify-center gap-4 px-screen">
          <BrandMark size={72} />
          <AppText variant="title" className="text-center" accessibilityRole="header">
            {t('common:errorBoundary.title')}
          </AppText>
          <AppText muted className="text-center">
            {t('common:errorBoundary.body')}
          </AppText>
        </View>
        <View className="px-screen pb-screen">
          <Button
            title={t('common:errorBoundary.retry')}
            analyticsId="error_retry"
            icon="refresh-cw"
            onPress={onRetry}
            fullWidth
          />
        </View>
      </SafeAreaView>
    </ScreenNameProvider>
  );
}
