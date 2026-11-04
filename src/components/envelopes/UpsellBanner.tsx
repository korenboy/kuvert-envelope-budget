import { View } from 'react-native';

import { AppText, Card, Icon } from '@/components/ui';
import { useT } from '@/hooks/use-t';
import { FREE_ENVELOPE_LIMIT } from '@/lib/entitlements';
import { openPaywall } from '@/lib/navigation/paywall';

/** Small home upsell when a free user is close to the envelope limit (paywall source home_banner). */
export function UpsellBanner({ activeCount }: { activeCount: number }) {
  const t = useT();
  const title = t('envelopes:banner.title', { count: activeCount, limit: FREE_ENVELOPE_LIMIT });
  return (
    <Card
      tone="accent"
      analyticsId="home_banner_pro"
      onPress={() => openPaywall('home_banner')}
      accessibilityLabel={`${title}. ${t('envelopes:banner.body')}`}
      className="flex-row items-center gap-3">
      <Icon name="sparkles" size={22} color="primary" />
      <View className="flex-1 gap-0.5">
        <AppText weight="semibold">{title}</AppText>
        <AppText variant="caption" muted>
          {t('envelopes:banner.body')}
        </AppText>
      </View>
      <Icon name="chevron-forward" size={18} color="textMuted" />
    </Card>
  );
}
