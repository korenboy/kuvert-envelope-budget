// Brand mark, "Kuvert Pro", the one-time-purchase promise and the launch-price badge.
import { View } from 'react-native';

import { BrandMark } from '@/components/brand';
import { AppText, Badge } from '@/components/ui';
import { LAUNCH_PRICE_BADGE } from '@/constants/app';

import { usePaywallT } from './use-paywall-t';

export function PaywallHeader() {
  const t = usePaywallT();
  return (
    <View className="items-center gap-3">
      <BrandMark size={72} />
      {LAUNCH_PRICE_BADGE ? (
        <View className="items-center">
          <Badge label={t('paywall:launchBadge')} tone="primary" icon="sparkles" />
        </View>
      ) : null}
      <AppText variant="display" className="text-center" accessibilityRole="header">
        {t('paywall:title')}
      </AppText>
      <AppText variant="headline" muted className="text-center">
        {t('paywall:subtitle')}
      </AppText>
    </View>
  );
}
