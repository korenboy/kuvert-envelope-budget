// The lock screen shown by AppLockGate (screen name `lock_screen`).
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandMark } from '@/components/brand';
import { AppText, Button, ScreenNameProvider } from '@/components/ui';

import type { LockKind } from './biometrics';

// TODO(integration): `settings:lock.*` keys are requested from agent B. Until they exist in
// settings.json, the typed t() would reject them, so it is loosened here and falls back to
// defaultValue. Remove the cast once the keys exist.
export type LooseT = (key: string, options: { defaultValue: string }) => string;

export function useLockStrings() {
  const { t: typedT } = useTranslation();
  const t = typedT as unknown as LooseT;
  return {
    title: t('settings:lock.title', { defaultValue: 'Kuvert is locked' }),
    body: t('settings:lock.body', { defaultValue: 'Unlock to see your budget.' }),
    unlock: t('settings:lock.unlock', { defaultValue: 'Unlock' }),
    prompt: t('settings:lock.prompt', { defaultValue: 'Unlock Kuvert' }),
    cancel: t('settings:lock.cancel', { defaultValue: 'Cancel' }),
    enablePrompt: t('settings:lock.enablePrompt', { defaultValue: 'Turn on Face ID lock' }),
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
