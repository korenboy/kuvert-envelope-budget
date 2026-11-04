import { Text, type TextProps, type TextStyle } from 'react-native';

import { typography, type TypeVariant } from '@/constants/theme';

export type TextVariant = TypeVariant;
export type TextWeight = 'regular' | 'medium' | 'semibold' | 'bold';
export type TextTone = 'default' | 'muted' | 'primary' | 'onPrimary' | 'danger' | 'success' | 'warning' | 'placeholder';

export type AppTextProps = TextProps & {
  variant?: TextVariant;
  /** Overrides the variant's default weight. */
  weight?: TextWeight;
  /** Shorthand for tone="muted". */
  muted?: boolean;
  /** Semantic color; defaults to the body text color. */
  tone?: TextTone;
  /** Tabular (fixed-width) digits. Use it for every money amount so columns line up. */
  tabular?: boolean;
  className?: string;
};

const WEIGHT: Record<TextWeight, TextStyle['fontWeight']> = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
};

const WEIGHT_OF_SCALE: Record<string, TextWeight> = { '400': 'regular', '500': 'medium', '600': 'semibold', '700': 'bold' };

const TONE_CLASS: Record<TextTone, string> = {
  default: 'text-text',
  muted: 'text-text-muted',
  primary: 'text-primary',
  onPrimary: 'text-primary-foreground',
  danger: 'text-danger',
  success: 'text-success',
  warning: 'text-warning',
  placeholder: 'text-placeholder',
};

const TABULAR: TextStyle = { fontVariant: ['tabular-nums'] };

/**
 * The only text component screens use: the system font (SF Pro) at the theme's type scale,
 * token colors and Dynamic Type (allowFontScaling stays on; pass maxFontSizeMultiplier only
 * where a layout would break, e.g. tab labels or the big amount).
 */
export function AppText({
  variant = 'body',
  weight,
  muted = false,
  tone = 'default',
  tabular = false,
  className = '',
  style,
  ...props
}: AppTextProps) {
  const resolvedTone = muted && tone === 'default' ? 'muted' : tone;
  const scale = typography[variant];
  const resolvedWeight = weight ?? WEIGHT_OF_SCALE[scale.fontWeight] ?? 'regular';
  return (
    <Text
      {...props}
      style={[
        { fontSize: scale.fontSize, lineHeight: scale.lineHeight, fontWeight: WEIGHT[resolvedWeight] },
        tabular ? TABULAR : null,
        style,
      ]}
      className={`${TONE_CLASS[resolvedTone]} ${className}`}
    />
  );
}
