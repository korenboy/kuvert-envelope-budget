import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useT } from '@/hooks/use-t';
import type { ScreenName } from '@/lib/analytics';

import { AppText } from './AppText';
import { IconButton } from './IconButton';
import { ScreenNameProvider, useTrackTap } from './screen-context';

export type SheetProps = {
  visible: boolean;
  /** Called on backdrop tap, the close button and the Android back button. */
  onClose: () => void;
  /** Analytics name of the sheet (sheets count as screens). */
  screenName: ScreenName;
  title: string;
  children: ReactNode;
  /** The primary action, pinned at the bottom (full width, with safe-area padding). */
  footer?: ReactNode;
  /** Destructive text buttons (Button variant "danger-text"), pinned just above the footer. */
  destructive?: ReactNode;
};

/** Tap outside the sheet to dismiss; rendered inside the sheet's ScreenNameProvider. */
function SheetBackdrop({ onClose }: { onClose: () => void }) {
  const t = useT();
  const trackTap = useTrackTap();
  return (
    <Pressable
      className="absolute inset-0 bg-overlay"
      onPress={() => {
        trackTap('sheet_backdrop');
        onClose();
      }}
      accessibilityRole="button"
      accessibilityLabel={t('common:actions.close')}
    />
  );
}

/**
 * In-screen bottom sheet built on Modal (for small pickers that are not routes): a rounded
 * top, a handle, a header with the title and a close button, scrolling content and the
 * primary action pinned at the bottom above the safe area.
 */
export function Sheet({ visible, onClose, screenName, title, children, footer, destructive }: SheetProps) {
  const t = useT();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <ScreenNameProvider name={screenName}>
        <KeyboardAvoidingView className="flex-1 justify-end" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <SheetBackdrop onClose={onClose} />
          <View className="max-h-[90%] rounded-t-xl bg-surface pt-2" accessibilityViewIsModal>
            <View className="mb-2 h-1 w-10 self-center rounded-full bg-border" />
            <View className="min-h-[44px] flex-row items-center gap-3 pe-3 ps-screen">
              <AppText variant="headline" accessibilityRole="header" className="flex-1">
                {title}
              </AppText>
              <IconButton
                icon="x"
                variant="plain"
                color="textMuted"
                analyticsId="sheet_close"
                accessibilityLabel={t('common:actions.close')}
                onPress={onClose}
              />
            </View>
            <ScrollView
              className="shrink"
              keyboardShouldPersistTaps="handled"
              contentContainerClassName="gap-4 p-screen"
              contentContainerStyle={footer === undefined && destructive === undefined ? { paddingBottom: Math.max(insets.bottom, 20) } : undefined}>
              {children}
            </ScrollView>
            {footer !== undefined || destructive !== undefined ? (
              <View className="gap-1 px-screen pt-2" style={{ paddingBottom: Math.max(insets.bottom, 16) }}>
                {destructive}
                {footer}
              </View>
            ) : null}
          </View>
        </KeyboardAvoidingView>
      </ScreenNameProvider>
    </Modal>
  );
}
