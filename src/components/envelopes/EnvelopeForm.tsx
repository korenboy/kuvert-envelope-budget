import { View } from 'react-native';

import { AmountField } from '@/components/common';
import { AppText, TextField } from '@/components/ui';
import { MAX_ENVELOPE_NAME_LENGTH } from '@/lib/data';
import { useT } from '@/hooks/use-t';

import { EmojiPicker } from './EmojiPicker';

export type EnvelopeFormValue = { name: string; emoji: string; targetText: string };

export type EnvelopeFormProps = {
  value: EnvelopeFormValue;
  onChange: (value: EnvelopeFormValue) => void;
  nameError?: string;
  targetError?: string;
  analyticsPrefix: string;
  autoFocusName?: boolean;
  /** Override the budget currency (onboarding). */
  currency?: string;
  /** Hide the target field (onboarding "Add your own"). */
  hideTarget?: boolean;
};

/** Name, emoji and optional monthly target of an envelope (new / edit sheets, onboarding). */
export function EnvelopeForm({
  value,
  onChange,
  nameError,
  targetError,
  analyticsPrefix,
  autoFocusName = false,
  currency,
  hideTarget = false,
}: EnvelopeFormProps) {
  const t = useT();
  return (
    <View className="gap-5">
      <TextField
        label={t('envelopes:form.name')}
        placeholder={t('envelopes:form.namePlaceholder')}
        value={value.name}
        onChangeText={(name) => onChange({ ...value, name })}
        maxLength={MAX_ENVELOPE_NAME_LENGTH}
        autoFocus={autoFocusName}
        autoCapitalize="sentences"
        returnKeyType="done"
        errorText={nameError}
      />
      <EmojiPicker value={value.emoji} onChange={(emoji) => onChange({ ...value, emoji })} analyticsPrefix={analyticsPrefix} />
      {hideTarget ? null : (
        <View className="gap-2">
          <AppText variant="caption" weight="medium" muted>
            {t('envelopes:form.target')}
          </AppText>
          <AmountField
            size="inline"
            label={t('envelopes:form.target')}
            hideLabel
            value={value.targetText}
            onChangeText={(targetText) => onChange({ ...value, targetText })}
            errorText={targetError}
            currency={currency}
          />
          {targetError ? (
            <AppText variant="caption" tone="danger" accessibilityLiveRegion="polite">
              {targetError}
            </AppText>
          ) : (
            <AppText variant="caption" muted>
              {t('envelopes:form.targetHelp')}
            </AppText>
          )}
        </View>
      )}
    </View>
  );
}
