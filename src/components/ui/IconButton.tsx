import type { PressableProps } from 'react-native';

import type { ColorToken } from '@/constants/theme';
import { light } from '@/lib/haptics';

import { Icon } from './Icon';
import type { IconName } from './icon-names';
import { PressableScale, shadowStyle } from './motion';
import { useTrackTap } from './screen-context';

export type IconButtonVariant = 'raised' | 'plain' | 'soft';

export type IconButtonProps = Omit<PressableProps, 'children' | 'style' | 'accessibilityLabel' | 'onPress'> & {
  icon: IconName;
  /** Required: the button has no visible text. */
  accessibilityLabel: string;
  /** Stable snake_case id logged with button_tap. Required. */
  analyticsId: string;
  onPress?: () => void;
  color?: ColorToken;
  /** raised: a surface circle with a card shadow. plain: no background (inside rows). soft: tinted circle. */
  variant?: IconButtonVariant;
};

const RAISED_SHADOW = shadowStyle('card');

const VARIANT_CLASS: Record<IconButtonVariant, string> = {
  raised: 'bg-surface',
  plain: '',
  soft: 'bg-primary-soft',
};

/** A round 44pt icon-only button (close, month arrows, reorder). */
export function IconButton({
  icon,
  accessibilityLabel,
  analyticsId,
  color = 'text',
  variant = 'raised',
  disabled,
  onPress,
  accessibilityState,
  ...props
}: IconButtonProps) {
  const trackTap = useTrackTap();
  return (
    <PressableScale
      {...props}
      disabled={disabled}
      onPress={() => {
        light();
        trackTap(analyticsId);
        onPress?.();
      }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ ...accessibilityState, disabled: disabled === true }}
      style={variant === 'raised' ? RAISED_SHADOW : undefined}
      className={`h-11 w-11 items-center justify-center rounded-full ${VARIANT_CLASS[variant]} ${disabled ? 'opacity-40' : ''}`}>
      <Icon name={icon} size={20} color={color} />
    </PressableScale>
  );
}
