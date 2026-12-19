import { View } from 'react-native';

import { MoneyText } from '@/components/common';
import { AppText, Badge, IconButton, IconTile, ListRow, ProgressBar } from '@/components/ui';
import { useMoney } from '@/hooks/use-format-money';
import { useT } from '@/hooks/use-t';
import type { EnvelopeMonth } from '@/lib/budget';
import { joinClauses } from '@/lib/i18n';

export type EnvelopeRowProps = {
  item: EnvelopeMonth;
  divider?: boolean;
  onPress: () => void;
  /** Edit mode: up/down buttons (and VoiceOver actions) instead of navigation. */
  reorder?: { canMoveUp: boolean; canMoveDown: boolean; onMoveUp: () => void; onMoveDown: () => void };
};

/** One envelope on the home list: emoji, name, available, fill bar, target caption, overspent badge. */
export function EnvelopeRow({ item, divider = false, onPress, reorder }: EnvelopeRowProps) {
  const t = useT();
  const money = useMoney();
  const { envelope, availableMinor, spentMinor, targetMinor, fill, overspent } = item;
  // A fraction (0..1, whole percents): the `envelopes:fillA11y` string formats it for the locale.
  const percent = Math.round(Math.min(1, Math.max(0, fill)) * 100) / 100;
  const targetCaption =
    targetMinor !== null ? t('envelopes:spentOfTarget', { spent: money.format(spentMinor), target: money.format(targetMinor) }) : null;
  const label = joinClauses([
    envelope.name,
    t('envelopes:availableA11y', { amount: money.format(availableMinor) }),
    targetCaption,
    overspent ? t('envelopes:overspent') : null,
  ].filter((part): part is string => part !== null));

  const subtitle = (
    <View className="gap-1.5 pt-1">
      <ProgressBar value={fill} tone={overspent ? 'danger' : 'primary'} />
      <View className="flex-row flex-wrap items-center gap-x-2 gap-y-1">
        {overspent ? <Badge label={t('envelopes:overspent')} tone="danger" icon="alert" /> : null}
        {targetCaption !== null ? (
          <AppText variant="caption" muted tabular>
            {targetCaption}
          </AppText>
        ) : null}
      </View>
    </View>
  );

  const amount = <MoneyText minor={availableMinor} weight="semibold" dangerWhenNegative />;

  if (reorder !== undefined) {
    return (
      <ListRow
        divider={divider}
        leading={<IconTile emoji={envelope.emoji} tone="accent" />}
        title={envelope.name}
        accessibilityLabel={envelope.name}
        accessibilityHint={t('envelopes:reorderHint')}
        accessibilityActions={[
          ...(reorder.canMoveUp ? [{ name: 'moveUp', label: t('envelopes:moveUp') }] : []),
          ...(reorder.canMoveDown ? [{ name: 'moveDown', label: t('envelopes:moveDown') }] : []),
        ]}
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === 'moveUp') reorder.onMoveUp();
          if (event.nativeEvent.actionName === 'moveDown') reorder.onMoveDown();
        }}
        trailing={
          <View className="flex-row gap-1">
            <IconButton
              icon="move-up"
              variant="plain"
              color="primary"
              disabled={!reorder.canMoveUp}
              analyticsId="home_reorder_up"
              accessibilityLabel={t('envelopes:moveUpNamed', { name: envelope.name })}
              onPress={reorder.onMoveUp}
            />
            <IconButton
              icon="move-down"
              variant="plain"
              color="primary"
              disabled={!reorder.canMoveDown}
              analyticsId="home_reorder_down"
              accessibilityLabel={t('envelopes:moveDownNamed', { name: envelope.name })}
              onPress={reorder.onMoveDown}
            />
          </View>
        }
      />
    );
  }

  return (
    <ListRow
      divider={divider}
      leading={<IconTile emoji={envelope.emoji} tone={overspent ? 'danger' : 'accent'} />}
      title={envelope.name}
      subtitle={subtitle}
      trailing={amount}
      analyticsId="home_envelope_open"
      onPress={onPress}
      accessibilityLabel={label}
      accessibilityValue={{ text: t('envelopes:fillA11y', { percent }) }}
      accessibilityHint={t('envelopes:openHint')}
    />
  );
}
