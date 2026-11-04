import { Pressable, View } from 'react-native';

import { light } from '@/lib/haptics';

import { AppText } from './AppText';
import { useTrackTap } from './screen-context';

export type SegmentOption<T extends string> = {
  value: T;
  label: string;
  /** Stable snake_case id logged with button_tap when this option is chosen. Required. */
  analyticsId: string;
};

export type SegmentedControlProps<T extends string> = {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Name of the whole group, announced by screen readers. */
  accessibilityLabel: string;
};

/** A row of mutually exclusive options (radio group). Every option logs button_tap. */
export function SegmentedControl<T extends string>({ options, value, onChange, accessibilityLabel }: SegmentedControlProps<T>) {
  const trackTap = useTrackTap();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel} className="flex-row gap-1 rounded-md bg-surface-muted p-1">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => {
              if (selected) return;
              light();
              trackTap(option.analyticsId);
              onChange(option.value);
            }}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={option.label}
            className={`min-h-[44px] flex-1 items-center justify-center rounded-sm px-3 py-1 ${
              selected ? 'bg-surface' : 'bg-transparent active:opacity-70'
            }`}>
            <AppText weight={selected ? 'semibold' : 'medium'} tone={selected ? 'primary' : 'muted'} className="text-center">
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}
