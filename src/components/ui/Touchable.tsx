import type { PressableProps } from 'react-native';

import { light } from '@/lib/haptics';

import { PressableScale, type PressableScaleProps } from './motion';

export type TouchableProps = Omit<PressableScaleProps, 'onPress'> & {
  /** Stable snake_case control id, used as testID. Required. */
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
 * a stable testID and a required label. Prefer Button / ListRow / Chip / Card when they fit.
 */
export function Touchable({ analyticsId, onPress, haptic = true, accessibilityRole = 'button', ...props }: TouchableProps) {
  return (
    <PressableScale
      testID={analyticsId}
      {...props}
      accessibilityRole={accessibilityRole}
      onPress={() => {
        if (haptic) light();
        onPress();
      }}
    />
  );
}
