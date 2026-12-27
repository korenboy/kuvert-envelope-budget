import type { ComponentRef, Ref } from 'react';
import { I18nManager, Pressable, TextInput, View, type TextStyle, type ViewStyle } from 'react-native';
import { useRef } from 'react';

import { AppText } from '@/components/ui';
import { colors, typography } from '@/constants/theme';
import { useMoney } from '@/hooks/use-format-money';
import { useT } from '@/hooks/use-t';
import { isRtlLanguage } from '@/lib/i18n/languages';
import { normalizeAmountText } from '@/lib/money';

export type AmountFieldProps = {
  value: string;
  onChangeText: (text: string) => void;
  /** Accessibility label (and the caption above the field unless hideLabel). */
  label: string;
  hideLabel?: boolean;
  errorText?: string;
  autoFocus?: boolean;
  /** 'big' for the transaction sheet / onboarding, 'inline' for rows (assign). */
  size?: 'big' | 'inline';
  /** Override the budget currency (onboarding before it is saved). */
  currency?: string;
  onSubmitEditing?: () => void;
  ref?: Ref<ComponentRef<typeof TextInput>>;
  /** Tone of the digits (e.g. danger for an expense). */
  tone?: 'default' | 'danger' | 'success';
};

const BIG: TextStyle = {
  fontSize: typography.amount.fontSize,
  fontWeight: typography.amount.fontWeight,
  fontVariant: ['tabular-nums'],
  minWidth: 60,
  padding: 0,
};
// End-aligned (the number sits at the trailing edge of its row): RN has no 'end', so pick by direction.
// The symbol sits on the same side as in MoneyText. The row follows the layout direction, so symbolFirst is right for Arabic
// amounts in the Arabic UI. Only a left-to-right amount format inside an RTL layout (pseudo-locale en-XB) needs a flipped row.
const rowDirection = (locale: string): ViewStyle | undefined =>
  I18nManager.isRTL && !isRtlLanguage(locale) ? { flexDirection: 'row-reverse' } : undefined;
const INLINE: TextStyle = {
  fontSize: typography.body.fontSize,
  fontVariant: ['tabular-nums'],
  textAlign: I18nManager.isRTL ? 'left' : 'right',
  padding: 0,
  minWidth: 64,
};

/** Keeps digits and one decimal separator (either '.' or ',', as typed). */
export function sanitizeAmountInput(text: string): string {
  let out = '';
  let seenSeparator = false;
  for (const ch of normalizeAmountText(text)) {
    if (ch >= '0' && ch <= '9') out += ch;
    else if ((ch === '.' || ch === ',') && !seenSeparator) {
      seenSeparator = true;
      out += ch;
    }
  }
  return out;
}

/**
 * The amount input: currency symbol + digits, decimal-pad keyboard, the locale's decimal
 * separator as placeholder. The text stays a string; parse it with useMoney().parse
 * (parseMoneyInput) on save and pass the parser error as errorText.
 */
export function AmountField({
  value,
  onChangeText,
  label,
  hideLabel = false,
  errorText,
  autoFocus,
  size = 'big',
  currency,
  onSubmitEditing,
  ref,
  tone = 'default',
}: AmountFieldProps) {
  const t = useT();
  const money = useMoney(currency);
  const localRef = useRef<ComponentRef<typeof TextInput>>(null);
  const hasError = errorText !== undefined && errorText !== '';
  const placeholder = money.toInput(0);
  const color = tone === 'danger' ? colors.danger : tone === 'success' ? colors.success : colors.text;
  const setRefs = (node: ComponentRef<typeof TextInput> | null) => {
    localRef.current = node;
    if (typeof ref === 'function') ref(node);
    else if (ref !== null && ref !== undefined) (ref as { current: ComponentRef<typeof TextInput> | null }).current = node;
  };

  const symbol = (
    <AppText
      variant={size === 'big' ? 'title' : 'body'}
      muted
      maxFontSizeMultiplier={size === 'big' ? 1.4 : undefined}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      {money.symbol}
    </AppText>
  );
  const input = (
    <TextInput
      ref={setRefs}
      value={value}
      onChangeText={(text) => onChangeText(sanitizeAmountInput(text))}
      keyboardType="decimal-pad"
      inputMode="decimal"
      autoFocus={autoFocus}
      placeholder={placeholder}
      placeholderTextColor={colors.placeholder}
      maxFontSizeMultiplier={size === 'big' ? 1.4 : 2}
      onSubmitEditing={onSubmitEditing}
      returnKeyType="done"
      // The bar above the number pad: React Native writes "Done" in English unless it gets a label.
      inputAccessoryViewButtonLabel={t('common:actions.done')}
      accessibilityLabel={label}
      accessibilityHint={hasError ? errorText : undefined}
      aria-invalid={hasError}
      style={[size === 'big' ? BIG : INLINE, { color }]}
    />
  );

  if (size === 'inline') {
    return (
      <View
        style={rowDirection(money.locale)}
        className={`min-h-[44px] min-w-[110px] flex-row items-center gap-1 rounded-sm border bg-surface px-3 ${
          hasError ? 'border-danger' : 'border-border'
        }`}>
        {money.symbolFirst ? symbol : null}
        {/* The minimum width makes the box grow for a three-letter symbol ("AED") instead of overlapping it. */}
        <View className="min-w-[72px] flex-1">{input}</View>
        {money.symbolFirst ? null : symbol}
      </View>
    );
  }

  return (
    <View className="gap-1">
      {hideLabel ? null : (
        <AppText variant="caption" weight="medium" muted>
          {label}
        </AppText>
      )}
      <Pressable
        style={rowDirection(money.locale)}
        onPress={() => localRef.current?.focus()}
        accessible={false}
        className={`min-h-[72px] flex-row items-center justify-center gap-1 rounded-lg border-2 bg-surface px-4 py-2 ${
          hasError ? 'border-danger' : 'border-primary-soft'
        }`}>
        {money.symbolFirst ? symbol : null}
        {input}
        {money.symbolFirst ? null : symbol}
      </Pressable>
      {hasError ? (
        <AppText variant="caption" tone="danger" accessibilityLiveRegion="polite" className="text-center">
          {errorText}
        </AppText>
      ) : null}
    </View>
  );
}
