// The lock screen shown by AppLockGate (screen name `lock_screen`).
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandMark } from '@/components/brand';
import { AppText, Button, ScreenNameProvider } from '@/components/ui';

import type { LockKind } from './biometrics';

export function useLockStrings() {
  const { t } = useTranslation('settings');
  return {
    title: t('lock.title'),
    body: t('lock.body'),
    unlock: t('lock.unlock'),
    prompt: t('lock.prompt'),
    cancel: t('lock.cancel'),
    enablePrompt: t('lock.enablePrompt'),
  };
}

export function LockScreen({ onUnlock, busy, kind }: { onUnlock: () => void; busy: boolean; kind: LockKind }) {
  const s = useLockStrings();
  return (
    <ScreenNameProvider name="lock_screen">
      <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
        <View className="flex-1 items-center justify-center gap-4 px-screen">
          <BrandMark size={88} />
          <AppText variant="title" className="text-center" accessibilityRole="header">
            {s.title}
          </AppText>
          <AppText muted className="text-center">
            {s.body}
          </AppText>
        </View>
        <View className="px-screen pb-screen">
          <Button title={s.unlock} analyticsId="lock_unlock" icon={kind === 'face_id' ? 'scan-face' : 'lock'} onPress={onUnlock} loading={busy} fullWidth />
        </View>
      </SafeAreaView>
    </ScreenNameProvider>
  );
}
