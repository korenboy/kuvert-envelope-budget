import { Pressable, View } from 'react-native';

import { light } from '@/lib/haptics';

import { AppText } from './AppText';
import { useTrackTap } from './screen-context';

export type ToggleProps = {
  label: string;
  /** Optional second line under the label. */
  hint?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  /** Stable snake_case id logged with button_tap. Required. */
  analyticsId: string;
  disabled?: boolean;
};

/** A row with an on/off switch. The whole row is the touch target. */
export function Toggle({ label, hint, value, onValueChange, analyticsId, disabled = false }: ToggleProps) {
  const trackTap = useTrackTap();
  return (
    <Pressable
      onPress={() => {
        light();
        trackTap(analyticsId);
        onValueChange(!value);
      }}
      disabled={disabled}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ checked: value, disabled }}
      className={`min-h-[52px] flex-row items-center gap-3 py-1 active:opacity-70 ${disabled ? 'opacity-50' : ''}`}>
      <View className="flex-1 gap-0.5">
        <AppText weight="medium">{label}</AppText>
        {hint ? (
          <AppText variant="caption" muted>
            {hint}
          </AppText>
        ) : null}
      </View>
      <ToggleSwitch value={value} />
    </Pressable>
  );
}

/** The switch graphic alone, decorative: put it in the trailing slot of a pressable row. */
export function ToggleSwitch({ value }: { value: boolean }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className={`h-[31px] w-[51px] justify-center rounded-full border-2 ${value ? 'border-primary bg-primary' : 'border-track bg-track'}`}>
      <View className={`mx-0.5 h-[23px] w-[23px] rounded-full bg-surface ${value ? 'self-end' : 'self-start'}`} />
    </View>
  );
}
