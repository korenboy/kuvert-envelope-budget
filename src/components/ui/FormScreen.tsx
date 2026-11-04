import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import type { ScreenName } from '@/lib/analytics';

import { ScreenHeader } from './ScreenHeader';
import { ScreenNameProvider } from './screen-context';

export type FormScreenProps = {
  screenName: ScreenName;
  title: string;
  subtitle?: string;
  /** Above the title (e.g. onboarding progress and back button). */
  top?: ReactNode;
  children: ReactNode;
  /** The pinned primary action (and anything under it); sits above the keyboard. */
  footer: ReactNode;
  edges?: readonly Edge[];
};

/**
 * A form page: a large title, scrolling fields and a footer pinned to the bottom, above the
 * keyboard (onboarding steps, pickers).
 */
export function FormScreen({ screenName, title, subtitle, top, children, footer, edges = ['top', 'bottom'] }: FormScreenProps) {
  return (
    <ScreenNameProvider name={screenName}>
      <SafeAreaView className="flex-1 bg-background" edges={edges}>
        <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          {top !== undefined ? <View className="px-screen pt-2">{top}</View> : null}
          <ScrollView
            className="flex-1"
            contentContainerClassName="gap-section px-screen pb-6 pt-3"
            keyboardShouldPersistTaps="handled">
            <ScreenHeader title={title} subtitle={subtitle} />
            {children}
          </ScrollView>
          <View className="gap-2 px-screen pb-4 pt-3">{footer}</View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ScreenNameProvider>
  );
}
