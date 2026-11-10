import type { ComponentRef, Ref } from 'react';
import { I18nManager, TextInput, type TextInputProps, type TextStyle, View } from 'react-native';

import { colors, typography } from '@/constants/theme';

import { AppText } from './AppText';

export type TextFieldVariant = 'default' | 'amount';

export type TextFieldProps = Omit<TextInputProps, 'style'> & {
  label: string;
  /** Hide the visible label (it is still the accessibility label). */
  hideLabel?: boolean;
  helperText?: string;
  /** Error message. When set, the field is styled and announced as invalid. */
  errorText?: string;
  disabled?: boolean;
  /**
   * "amount" uses the decimal keyboard and tabular digits. The field stays a plain string:
   * parse it with parseMoneyInput (@/lib/money) and show the parser's error as errorText.
   * For the big amount with the currency symbol use AmountField (@/components/common).
   */
  variant?: TextFieldVariant;
  /** Classes for the outer container (e.g. flex-1 inside a row). */
  containerClassName?: string;
  ref?: Ref<ComponentRef<typeof TextInput>>;
};

// Start-aligned explicitly: iOS "natural" alignment follows the keyboard language, so text typed
// with a right-to-left keyboard would otherwise jump to the end of the field in this LTR app.
const BODY: TextStyle = { fontSize: typography.body.fontSize, textAlign: I18nManager.isRTL ? 'right' : 'left' };
const AMOUNT: TextStyle = { fontSize: typography.body.fontSize, fontVariant: ['tabular-nums'] };

/** Labeled text input with the token styles. Grows with Dynamic Type (min height only). */
export function TextField({
    label,
    hideLabel = false,
    helperText,
    errorText,
    disabled = false,
    variant = 'default',
    containerClassName = '',
    editable,
    accessibilityLabel,
    ref,
    ...props
}: TextFieldProps) {
  const hasError = errorText !== undefined && errorText !== '';
  const isEditable = !disabled && editable !== false;
  const amountProps: TextInputProps = variant === 'amount' ? { keyboardType: 'decimal-pad', inputMode: 'decimal' } : {};

  return (
    <View className={`gap-1 ${containerClassName}`}>
      {hideLabel ? null : (
        <AppText variant="caption" weight="medium" muted>
          {label}
        </AppText>
      )}
      <TextInput
        ref={ref}
        {...amountProps}
        {...props}
        style={variant === 'amount' ? AMOUNT : BODY}
        editable={isEditable}
        placeholderTextColor={colors.placeholder}
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityHint={hasError ? errorText : helperText}
        accessibilityState={{ disabled: !isEditable }}
        aria-invalid={hasError}
        className={`min-h-[48px] rounded-md border bg-surface px-4 py-2 text-text ${hasError ? 'border-danger' : 'border-border'} ${
          isEditable ? '' : 'opacity-50'
        }`}
      />
      {hasError ? (
        <AppText variant="caption" tone="danger" accessibilityLiveRegion="polite">
          {errorText}
        </AppText>
      ) : helperText ? (
        <AppText variant="caption" muted>
          {helperText}
        </AppText>
      ) : null}
    </View>
  );
}
