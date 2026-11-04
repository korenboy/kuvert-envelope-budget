import { ActivityIndicator, type PressableProps, type ViewStyle } from 'react-native';

import { colors, type ColorToken } from '@/constants/theme';
import { light } from '@/lib/haptics';

import { AppText, type TextTone } from './AppText';
import { Icon } from './Icon';
import type { IconName } from './icon-names';
import { PressableScale, shadowStyle } from './motion';
import { useTrackTap } from './screen-context';

/**
 * primary: filled brand green. secondary: soft green with green text. outline: surface with a
 * border. ghost: text only. danger: outlined in the danger color. danger-text: borderless
 * destructive text button (above a sheet's primary action). inverse: white on a green surface.
 */
export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'danger-text' | 'inverse';
/** md is 52pt tall, sm 40pt (its hit area still reaches 44pt). */
export type ButtonSize = 'md' | 'sm';

export type ButtonProps = Omit<PressableProps, 'children' | 'style' | 'onPress'> & {
  title: string;
  /** Stable snake_case id logged with button_tap (e.g. `home_assign`). Required. */
  analyticsId: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Leading icon. */
  icon?: IconName;
  /** Floating shadow for the screen's main call to action. Primary variant only. */
  elevated?: boolean;
  /** Shows a spinner and disables the button. */
  loading?: boolean;
  fullWidth?: boolean;
};

// Every variant has a 2px border so all buttons keep the same size.
const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary: 'border-2 border-primary bg-primary',
  secondary: 'border-2 border-primary-soft bg-primary-soft',
  outline: 'border-2 border-border bg-surface',
  ghost: 'border-2 border-transparent bg-transparent',
  danger: 'border-2 border-danger bg-surface',
  'danger-text': 'border-2 border-transparent bg-transparent',
  inverse: 'border-2 border-surface bg-surface',
};

const VARIANT_TONE: Record<ButtonVariant, TextTone> = {
  primary: 'onPrimary',
  secondary: 'primary',
  outline: 'default',
  ghost: 'primary',
  danger: 'danger',
  'danger-text': 'danger',
  inverse: 'primary',
};

const CONTENT_COLOR: Record<ButtonVariant, ColorToken> = {
  primary: 'primaryForeground',
  secondary: 'primary',
  outline: 'text',
  ghost: 'primary',
  danger: 'danger',
  'danger-text': 'danger',
  inverse: 'primary',
};

// No fixed height: the label may grow with Dynamic Type. min-h keeps the standard size.
const SIZE_CLASS: Record<ButtonSize, string> = {
  md: 'min-h-[52px] px-5 py-2',
  sm: 'min-h-[40px] px-3 py-1',
};

// sm is 40pt tall: the extra 2pt above and below keep the touch target at 44pt.
const SM_HIT_SLOP = { top: 2, bottom: 2 };

const FULL_WIDTH: ViewStyle = { width: '100%' };
const INTRINSIC: ViewStyle = { alignSelf: 'flex-start' };

/** Pressable button with the Kuvert variants. Logs button_tap and gives a light haptic. */
export function Button({
  title,
  analyticsId,
  variant = 'primary',
  size = 'md',
  icon,
  elevated = false,
  loading = false,
  fullWidth = false,
  disabled = false,
  accessibilityLabel,
  accessibilityState,
  onPress,
  ...props
}: ButtonProps) {
  const trackTap = useTrackTap();
  const inactive = disabled === true || loading;
  const classes = [
    'min-w-[44px] flex-row items-center justify-center gap-2',
    variant === 'inverse' ? 'rounded-full' : 'rounded-md',
    VARIANT_CLASS[variant],
    SIZE_CLASS[size],
    inactive ? 'opacity-50' : '',
  ].join(' ');

  return (
    <PressableScale
      {...props}
      containerStyle={fullWidth ? FULL_WIDTH : INTRINSIC}
      style={elevated && variant === 'primary' && !inactive ? shadowStyle('floating') : undefined}
      className={classes}
      disabled={inactive}
      hitSlop={size === 'sm' ? SM_HIT_SLOP : undefined}
      onPress={() => {
        light();
        trackTap(analyticsId);
        onPress?.();
      }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ ...accessibilityState, disabled: inactive, busy: loading }}>
      {loading ? (
        <ActivityIndicator size="small" color={colors[CONTENT_COLOR[variant]]} />
      ) : icon !== undefined ? (
        <Icon name={icon} size={size === 'sm' ? 18 : 20} color={CONTENT_COLOR[variant]} />
      ) : null}
      <AppText
        variant={size === 'sm' ? 'callout' : 'body'}
        weight="semibold"
        tone={VARIANT_TONE[variant]}
        className="shrink text-center">
        {title}
      </AppText>
    </PressableScale>
  );
}
