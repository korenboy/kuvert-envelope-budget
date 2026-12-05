import { View, type ViewProps } from 'react-native';

import { PressableScale, shadowStyle } from './motion';
import type { OptionalPress } from './screen-context';

export type CardTone = 'surface' | 'muted' | 'primary' | 'danger' | 'warning' | 'accent';

export type CardProps = Omit<ViewProps, 'onPress'> &
  OptionalPress & {
    /** The flat look: a border and no shadow (warnings, nested panels). */
    outlined?: boolean;
    tone?: CardTone;
    className?: string;
  };

const TONE_CLASS: Record<CardTone, string> = {
  surface: 'bg-surface',
  muted: 'bg-surface-muted',
  primary: 'bg-primary',
  danger: 'bg-danger-soft',
  warning: 'bg-warning-soft',
  accent: 'bg-accent-soft',
};

const CARD_SHADOW = shadowStyle('card');

/**
 * Surface container with rounded corners, padding and a soft shadow; pressable with
 * `onPress` + `analyticsId` (its testID). Pass accessibilityLabel for a pressable card.
 */
export function Card({
  onPress,
  onLongPress,
  analyticsId,
  outlined = false,
  tone = 'surface',
  className = '',
  style,
  children,
  ...props
}: CardProps) {
  const look = `rounded-lg p-card ${TONE_CLASS[tone]} ${outlined ? 'border border-border' : ''}`;
  const shadow = outlined || tone !== 'surface' ? null : CARD_SHADOW;
  if (onPress === undefined) {
    return (
      <View {...props} style={[shadow, style]} className={`${look} ${className}`}>
        {children}
      </View>
    );
  }
  return (
    <PressableScale
      testID={analyticsId}
      {...props}
      onPress={() => {
        onPress();
      }}
      onLongPress={onLongPress}
      style={[shadow, style]}
      accessibilityRole={props.accessibilityRole ?? 'button'}
      className={`${look} min-h-[44px] ${className}`}>
      {children}
    </PressableScale>
  );
}
