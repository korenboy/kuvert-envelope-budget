import type { PressableProps } from 'react-native';

import { light } from '@/lib/haptics';

import { PressableScale, type PressableScaleProps } from './motion';
import { useTrackTap } from './screen-context';

export type TouchableProps = Omit<PressableScaleProps, 'onPress'> & {
  /** Stable snake_case id logged with button_tap. Required. */
  analyticsId: string;
  onPress: () => void;
  /** Screen reader name. Required: custom pressables have no implicit label. */
  accessibilityLabel: string;
  accessibilityRole?: PressableProps['accessibilityRole'];
  /** Light haptic on press (default true). */
  haptic?: boolean;
};

/**
 * A custom-shaped pressable (calendar day, emoji choice, envelope choice) with press feedback,
 * button_tap logging and a required label. Prefer Button / ListRow / Chip / Card when they fit.
 */
export function Touchable({ analyticsId, onPress, haptic = true, accessibilityRole = 'button', ...props }: TouchableProps) {
  const trackTap = useTrackTap();
  return (
    <PressableScale
      {...props}
      accessibilityRole={accessibilityRole}
      onPress={() => {
        if (haptic) light();
        trackTap(analyticsId);
        onPress();
      }}
    />
  );
}
