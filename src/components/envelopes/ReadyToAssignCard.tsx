import { View } from 'react-native';

import { joinClauses } from '@/lib/i18n';
import { MoneyText } from '@/components/common';
import { AppText, Button, Card, Icon } from '@/components/ui';
import { useMoney } from '@/hooks/use-format-money';
import { useT } from '@/hooks/use-t';
import type { MinorUnits } from '@/lib/data';

export type ReadyToAssignCardProps = {
  amountMinor: MinorUnits;
  onAssign: () => void;
};

/** The home hero: Ready to Assign (danger + hint when negative) and the Assign button. */
export function ReadyToAssignCard({ amountMinor, onAssign }: ReadyToAssignCardProps) {
  const t = useT();
  const money = useMoney();
  const negative = amountMinor < 0;
  const formatted = money.format(amountMinor);
  return (
    <Card tone={negative ? 'danger' : 'primary'} className="gap-3 p-card-loose">
      <View accessible accessibilityLabel={joinClauses([t('envelopes:readyToAssign'), formatted])} className="gap-1">
        <AppText variant="callout" weight="semibold" tone={negative ? 'danger' : 'onPrimary'}>
          {t('envelopes:readyToAssign')}
        </AppText>
        <MoneyText minor={amountMinor} variant="amount" tone={negative ? 'danger' : 'onPrimary'} maxFontSizeMultiplier={1.3} />
      </View>
      {negative ? (
        <View className="flex-row items-start gap-2" accessibilityLiveRegion="polite">
          <Icon name="alert" size={18} color="danger" />
          <AppText variant="callout" tone="danger" className="flex-1">
            {t('envelopes:rtaNegativeHint')}
          </AppText>
        </View>
      ) : amountMinor === 0 ? (
        <AppText variant="caption" tone="onPrimary">
          {t('envelopes:rtaZeroHint')}
        </AppText>
      ) : null}
      <Button
        title={t('envelopes:assign')}
        icon="hand-coins"
        variant={negative ? 'primary' : 'inverse'}
        size="sm"
        analyticsId="home_assign"
        accessibilityHint={t('envelopes:assignHint')}
        onPress={onAssign}
      />
    </Card>
  );
}
