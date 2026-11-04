import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { Chip, TextField } from '@/components/ui';
import { MAX_PAYEE_LENGTH } from '@/lib/data';
import { useT } from '@/hooks/use-t';

export type PayeeFieldProps = {
  value: string;
  onChangeText: (text: string) => void;
  /** A suggestion was picked (also passed to onChangeText). */
  onPick: (payee: string) => void;
  suggestions: readonly string[];
};

const MAX_SUGGESTIONS = 4;

/** Payee input with autocomplete chips from previous payees. */
export function PayeeField({ value, onChangeText, onPick, suggestions }: PayeeFieldProps) {
  const t = useT();
  const [focused, setFocused] = useState(false);
  const matches = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (q === '') return suggestions.slice(0, MAX_SUGGESTIONS);
    const starts = suggestions.filter((p) => p.toLowerCase().startsWith(q) && p.toLowerCase() !== q);
    const contains = suggestions.filter((p) => !p.toLowerCase().startsWith(q) && p.toLowerCase().includes(q));
    return [...starts, ...contains].slice(0, MAX_SUGGESTIONS);
  }, [value, suggestions]);

  return (
    <View className="gap-2">
      <TextField
        label={t('transactions:payee')}
        placeholder={t('transactions:payeePlaceholder')}
        value={value}
        onChangeText={onChangeText}
        maxLength={MAX_PAYEE_LENGTH}
        autoCapitalize="words"
        autoCorrect={false}
        returnKeyType="done"
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
      />
      {focused && matches.length > 0 ? (
        <View accessibilityLabel={t('transactions:payeeSuggestions')} className="flex-row flex-wrap gap-2">
          {matches.map((p) => (
            <Chip key={p} label={p} icon="refresh-cw" analyticsId="transaction_payee_suggestion" onPress={() => onPick(p)} />
          ))}
        </View>
      ) : null}
    </View>
  );
}
