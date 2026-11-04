import { View } from 'react-native';

import { AppText, Touchable } from '@/components/ui';
import { ENVELOPE_EMOJIS } from '@/constants/templates';
import { useT } from '@/hooks/use-t';

export type EmojiPickerProps = {
  value: string;
  onChange: (emoji: string) => void;
  /** Prefix for analytics ids (`envelope_form` → `envelope_form_emoji`). */
  analyticsPrefix: string;
};

/** A wrapping grid of envelope emoji (content, not icons); 44pt cells, radio semantics. */
export function EmojiPicker({ value, onChange, analyticsPrefix }: EmojiPickerProps) {
  const t = useT();
  const choices = ENVELOPE_EMOJIS.includes(value) ? ENVELOPE_EMOJIS : [value, ...ENVELOPE_EMOJIS];
  return (
    <View className="gap-2">
      <AppText variant="caption" weight="medium" muted>
        {t('envelopes:form.emoji')}
      </AppText>
      <View accessibilityRole="radiogroup" accessibilityLabel={t('envelopes:form.emoji')} className="flex-row flex-wrap gap-2">
        {choices.map((emoji) => {
          const selected = emoji === value;
          return (
            <Touchable
              key={emoji}
              analyticsId={`${analyticsPrefix}_emoji`}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={emoji}
              onPress={() => onChange(emoji)}
              className={`h-12 w-12 items-center justify-center rounded-sm border-2 ${
                selected ? 'border-primary bg-primary-soft' : 'border-transparent bg-surface-muted'
              }`}>
              <AppText variant="title" maxFontSizeMultiplier={1.2}>
                {emoji}
              </AppText>
            </Touchable>
          );
        })}
      </View>
    </View>
  );
}
