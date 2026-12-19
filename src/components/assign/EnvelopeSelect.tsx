import { useEffect, useState } from 'react';
import { joinClauses } from '@/lib/i18n';
import { View } from 'react-native';

import { MoneyText } from '@/components/common';
import { AppText, Card, Icon, IconTile, ListRow, Sheet } from '@/components/ui';
import { useMoney } from '@/hooks/use-format-money';
import { useT } from '@/hooks/use-t';
import type { EnvelopeMonth } from '@/lib/budget';
import type { Id, MinorUnits } from '@/lib/data';
import { trackScreen } from '@/lib/analytics';

/** An envelope id, or 'rta' for Ready to Assign. */
export type MoneyPlace = Id | 'rta';

export type EnvelopeSelectProps = {
  label: string;
  value: MoneyPlace | null;
  onChange: (value: MoneyPlace) => void;
  items: readonly EnvelopeMonth[];
  /** Offer Ready to Assign as a choice (with its amount). */
  rtaMinor?: MinorUnits;
  /** Hidden choices (e.g. the envelope being archived). */
  exclude?: readonly MoneyPlace[];
  analyticsId: string;
  errorText?: string;
};

/** A "from"/"to" field: shows the chosen envelope; tapping opens a list sheet with balances. */
export function EnvelopeSelect({ label, value, onChange, items, rtaMinor, exclude = [], analyticsId, errorText }: EnvelopeSelectProps) {
  const t = useT();
  const money = useMoney();
  const [open, setOpen] = useState(false);
  const selected = value === 'rta' ? undefined : items.find((i) => i.envelope.id === value);
  const name = value === 'rta' ? t('envelopes:readyToAssign') : (selected?.envelope.name ?? t('assign:move.choose'));
  const amount = value === 'rta' ? rtaMinor : selected?.availableMinor;
  useEffect(() => {
    if (open) trackScreen('envelope_picker_sheet');
  }, [open]);
  const choices = items.filter((i) => !exclude.includes(i.envelope.id));

  return (
    <View className="gap-1">
      <AppText variant="caption" weight="medium" muted>
        {label}
      </AppText>
      <Card
        outlined
        analyticsId={analyticsId}
        onPress={() => setOpen(true)}
        accessibilityLabel={joinClauses(amount !== undefined ? [label, name, money.format(amount)] : [label, name])}
        accessibilityHint={t('assign:move.chooseHint')}
        className={`flex-row items-center gap-3 ${errorText ? 'border-danger' : ''}`}>
        {value === 'rta' ? (
          <IconTile icon="wallet" tone="primary" />
        ) : selected !== undefined ? (
          <IconTile emoji={selected.envelope.emoji} tone="accent" />
        ) : (
          <IconTile icon="envelopes" />
        )}
        <View className="flex-1 gap-0.5">
          <AppText weight="medium" tone={value === null ? 'placeholder' : 'default'}>
            {name}
          </AppText>
          {amount !== undefined ? (
            <AppText variant="caption" muted tabular tone={amount < 0 ? 'danger' : 'muted'}>
              {t('assign:available', { amount: money.format(amount) })}
            </AppText>
          ) : null}
        </View>
        <Icon name="chevron-down" size={18} color="textMuted" />
      </Card>
      {errorText ? (
        <AppText variant="caption" tone="danger" accessibilityLiveRegion="polite">
          {errorText}
        </AppText>
      ) : null}
      <Sheet visible={open} onClose={() => setOpen(false)} screenName="envelope_picker_sheet" title={label}>
        <View>
          {rtaMinor !== undefined && !exclude.includes('rta') ? (
            <ListRow
              leading={<IconTile icon="wallet" tone="primary" />}
              title={t('envelopes:readyToAssign')}
              trailing={<MoneyText minor={rtaMinor} dangerWhenNegative />}
              analyticsId={`${analyticsId}_rta`}
              accessibilityState={{ selected: value === 'rta' }}
              accessibilityLabel={joinClauses([t('envelopes:readyToAssign'), money.format(rtaMinor)])}
              onPress={() => {
                onChange('rta');
                setOpen(false);
              }}
            />
          ) : null}
          {choices.map((item, index) => (
            <ListRow
              key={item.envelope.id}
              divider={index > 0 || (rtaMinor !== undefined && !exclude.includes('rta'))}
              leading={<IconTile emoji={item.envelope.emoji} tone={item.overspent ? 'danger' : 'accent'} />}
              title={item.envelope.name}
              trailing={
                <View className="flex-row items-center gap-2">
                  <MoneyText minor={item.availableMinor} dangerWhenNegative />
                  {item.envelope.id === value ? <Icon name="check" size={18} color="primary" /> : null}
                </View>
              }
              analyticsId={`${analyticsId}_envelope`}
              accessibilityState={{ selected: item.envelope.id === value }}
              accessibilityLabel={joinClauses([item.envelope.name, money.format(item.availableMinor)])}
              onPress={() => {
                onChange(item.envelope.id);
                setOpen(false);
              }}
            />
          ))}
        </View>
      </Sheet>
    </View>
  );
}
