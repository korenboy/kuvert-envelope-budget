import { View } from 'react-native';

import { AppText, Chip } from '@/components/ui';
import { useMoney } from '@/hooks/use-format-money';
import { useT } from '@/hooks/use-t';
import type { EnvelopeMonth } from '@/lib/budget';
import type { Id } from '@/lib/data';

export type EnvelopePickerProps = {
  /** Envelopes in display order (recently used first). */
  items: readonly EnvelopeMonth[];
  value: Id | null;
  onChange: (id: Id) => void;
  errorText?: string;
  /** Caption under the label (e.g. "Picked from this payee"). */
  note?: string;
  analyticsId: string;
};

/** The envelope choice of an expense: chips with emoji, name and available amount. */
export function EnvelopePicker({ items, value, onChange, errorText, note, analyticsId }: EnvelopePickerProps) {
  const t = useT();
  const money = useMoney();
  return (
    <View className="gap-2">
      <AppText variant="caption" weight="medium" muted>
        {t('transactions:envelope')}
      </AppText>
      {note !== undefined ? (
        <AppText variant="caption" tone="primary" accessibilityLiveRegion="polite">
          {note}
        </AppText>
      ) : null}
      <View accessibilityRole="radiogroup" accessibilityLabel={t('transactions:envelope')} className="flex-row flex-wrap gap-2">
        {items.map((item) => (
          <Chip
            key={item.envelope.id}
            role="radio"
            label={item.envelope.name}
            leading={<AppText maxFontSizeMultiplier={1.3}>{item.envelope.emoji}</AppText>}
            caption={t('transactions:availableShort', { amount: money.format(item.availableMinor) })}
            selected={item.envelope.id === value}
            analyticsId={analyticsId}
            onPress={() => onChange(item.envelope.id)}
          />
        ))}
      </View>
      {errorText ? (
        <AppText variant="caption" tone="danger" accessibilityLiveRegion="polite">
          {errorText}
        </AppText>
      ) : null}
    </View>
  );
}
