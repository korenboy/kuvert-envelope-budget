// The Pro benefits list (SPEC §4.8). v1.1 features are marked "Coming soon", never with dates.
import { View } from 'react-native';

import { AppText, Badge, Card, Icon, type IconName } from '@/components/ui';

import { usePaywallT } from './use-paywall-t';

type Benefit = { icon: IconName; title: string; body: string };

export function PaywallBenefits() {
  const t = usePaywallT();
  const benefits: Benefit[] = [
    {
      icon: 'envelopes',
      title: t('paywall:benefits.unlimitedEnvelopes.title'),
      body: t('paywall:benefits.unlimitedEnvelopes.body'),
    },
    { icon: 'calendar', title: t('paywall:benefits.fullHistory.title'), body: t('paywall:benefits.fullHistory.body') },
    { icon: 'scan-face', title: t('paywall:benefits.faceId.title'), body: t('paywall:benefits.faceId.body') },
    { icon: 'file-down', title: t('paywall:benefits.csvExport.title'), body: t('paywall:benefits.csvExport.body') },
    { icon: 'sparkles', title: t('paywall:benefits.future.title'), body: t('paywall:benefits.future.body') },
  ];
  const comingSoon = [t('paywall:comingSoon.csvImport'), t('paywall:comingSoon.recurring'), t('paywall:comingSoon.widgets')];
  const comingSoonLabel = t('paywall:comingSoon.label');

  return (
    <Card className="gap-4">
      {benefits.map((b) => (
        <View key={b.icon} className="flex-row items-start gap-3" accessible accessibilityLabel={`${b.title}. ${b.body}`}>
          <View className="h-9 w-9 items-center justify-center rounded-full bg-primary-soft">
            <Icon name={b.icon} size={18} color="primary" />
          </View>
          <View className="flex-1 gap-0.5">
            <AppText weight="semibold">{b.title}</AppText>
            <AppText variant="callout" muted>
              {b.body}
            </AppText>
          </View>
        </View>
      ))}
      <View className="gap-2 ps-12">
        {comingSoon.map((label) => (
          <View
            key={label}
            className="flex-row items-center justify-between gap-2"
            accessible
            accessibilityLabel={`${label}, ${comingSoonLabel}`}>
            <AppText variant="callout" className="flex-1">
              {label}
            </AppText>
            <Badge label={comingSoonLabel} tone="neutral" />
          </View>
        ))}
      </View>
    </Card>
  );
}
