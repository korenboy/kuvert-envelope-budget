import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useT } from '@/hooks/use-t';
import type { ScreenName } from '@/lib/analytics';

import { AppText } from './AppText';
import { IconButton } from './IconButton';
import { ScreenNameProvider } from './screen-context';

export type SheetScreenProps = {
  /** Analytics name; sheets count as screens. */
  screenName: ScreenName;
  title: string;
  /** Close button (X). Swipe-down dismisses the route as well. */
  onClose: () => void;
  /** Stable analytics id of the close button (e.g. `transaction_close`). */
  closeAnalyticsId: string;
  children: ReactNode;
  /** Pinned under the header, outside the scroll view (e.g. the live Ready to Assign). */
  header?: ReactNode;
  /** The primary action, pinned at the bottom above the keyboard and the safe area. */
  footer?: ReactNode;
  /** Destructive text buttons, pinned just above the footer. */
  destructive?: ReactNode;
};

/**
 * The shell of a route presented as a sheet (Stack `presentation: 'modal'`): a grabber, the
 * title with a close button, scrolling content and the primary action pinned at the bottom.
 */
export function SheetScreen({ screenName, title, onClose, closeAnalyticsId, children, header, footer, destructive }: SheetScreenProps) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const hasFooter = footer !== undefined || destructive !== undefined;
  return (
    <ScreenNameProvider name={screenName}>
      {/* The keyboard frame is in window coordinates but the sheet starts below the top inset: without
          this offset the footer ends up under the keyboard's Done bar. A constant, not a measurement,
          because autoFocus raises the keyboard before a layout event could update state. */}
      <KeyboardAvoidingView
        className="flex-1 bg-surface"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={insets.top}>
        <View className="pt-2">
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            className="mb-1 h-1 w-10 self-center rounded-full bg-border"
          />
          <View className="min-h-[52px] flex-row items-center gap-3 pe-3 ps-screen">
            <AppText variant="title" accessibilityRole="header" className="flex-1">
              {title}
            </AppText>
            <IconButton
              icon="x"
              variant="soft"
              color="textMuted"
              analyticsId={closeAnalyticsId}
              accessibilityLabel={t('common:actions.close')}
              onPress={onClose}
            />
          </View>
          {header}
        </View>
        <ScrollView
          className="flex-1"
          keyboardShouldPersistTaps="handled"
          contentContainerClassName="gap-5 px-screen pb-6 pt-3"
          contentContainerStyle={hasFooter ? undefined : { paddingBottom: Math.max(insets.bottom, 24) }}>
          {children}
        </ScrollView>
        {hasFooter ? (
          <View className="gap-1 border-t border-divider bg-surface px-screen pt-3" style={{ paddingBottom: Math.max(insets.bottom, 16) }}>
            {destructive}
            {footer}
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </ScreenNameProvider>
  );
}
