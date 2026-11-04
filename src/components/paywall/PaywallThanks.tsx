// Shown after a purchase / restore, and when the user already owns Pro.
import { View } from 'react-native';

import { AppText, Button, Icon } from '@/components/ui';

import { usePaywallT } from './use-paywall-t';

export function PaywallThanks({ onDone }: { onDone: () => void }) {
  const t = usePaywallT();
  return (
    <View className="flex-1 justify-between gap-section pb-screen">
      <View className="flex-1 items-center justify-center gap-4">
        <View className="h-16 w-16 items-center justify-center rounded-full bg-success-soft">
          <Icon name="circle-check" size={32} color="success" />
        </View>
        <AppText variant="title" className="text-center" accessibilityRole="header">
          {t('paywall:thanks.title')}
        </AppText>
        <AppText muted className="text-center">
          {t('paywall:thanks.body')}
        </AppText>
      </View>
      <Button title={t('paywall:thanks.done')} analyticsId="paywall_done" onPress={onDone} fullWidth />
    </View>
  );
}
