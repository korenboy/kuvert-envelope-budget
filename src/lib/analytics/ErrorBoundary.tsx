// Root error boundary: recordError + a friendly screen with "Try again" (screen `error_screen`).
// It sits outside DataProvider, so it cannot read the analytics opt-out: if the app crashes
// before the setting was applied, the native SDK's persisted switch decides (resolvePendingCollection).
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandMark } from '@/components/brand';
import { AppText, Button, ScreenNameProvider } from '@/components/ui';

import { breadcrumb, recordError, resolvePendingCollection, track, trackScreen } from './index';

type Props = { children: ReactNode };
type State = { failed: boolean };

export class AppErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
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

// TODO(integration): `common:errorBoundary.*` keys are requested from agent B; t() is loosened
// until they exist in common.json (falls back to defaultValue). Remove the cast then.
type LooseT = (key: string, options: { defaultValue: string }) => string;

function ErrorScreen({ onRetry }: { onRetry: () => void }) {
  const { t: typedT } = useTranslation();
  const t = typedT as unknown as LooseT;
  return (
    <ScreenNameProvider name="error_screen">
      <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
        <View className="flex-1 items-center justify-center gap-4 px-screen">
          <BrandMark size={72} />
          <AppText variant="title" className="text-center" accessibilityRole="header">
            {t('common:errorBoundary.title', { defaultValue: 'Something went wrong' })}
          </AppText>
          <AppText muted className="text-center">
            {t('common:errorBoundary.body', {
              defaultValue: 'Kuvert ran into a problem. Your data is safe on this iPhone. Please try again.',
            })}
          </AppText>
        </View>
        <View className="px-screen pb-screen">
          <Button
            title={t('common:errorBoundary.retry', { defaultValue: 'Try again' })}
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
