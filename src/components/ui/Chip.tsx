import type { ReactNode } from 'react';
import { View, type PressableProps } from 'react-native';

import { light } from '@/lib/haptics';

import { AppText } from './AppText';
import { Icon } from './Icon';
import type { IconName } from './icon-names';
import { PressableScale } from './motion';
import { useTrackTap } from './screen-context';

export type ChipProps = Omit<PressableProps, 'children' | 'style' | 'onPress'> & {
  label: string;
  /** Stable snake_case id logged with button_tap. Required. */
  analyticsId: string;
  onPress: () => void;
  selected?: boolean;
  /** Content before the label (an envelope emoji). */
  leading?: ReactNode;
  icon?: IconName;
  /** A second muted line (e.g. an envelope's available amount). */
  caption?: string;
  /** Selection chips are announced as checkboxes, filters as radio buttons, actions as buttons. */
  role?: 'checkbox' | 'radio' | 'button';
};

/** Small pressable pill (filters, templates, envelope picker). Keeps a 44pt touch target. */
export function Chip({
  label,
  analyticsId,
  onPress,
  selected = false,
  leading,
  icon,
  caption,
  role = 'button',
  accessibilityLabel,
  disabled,
  ...props
}: ChipProps) {
  const trackTap = useTrackTap();
  const state = role === 'button' ? { selected, disabled: disabled === true } : { checked: selected, disabled: disabled === true };
  return (
    <PressableScale
      {...props}
      disabled={disabled}
      onPress={() => {
        light();
        trackTap(analyticsId);
        onPress();
      }}
      accessibilityRole={role}
      accessibilityState={state}
      accessibilityLabel={accessibilityLabel ?? (caption !== undefined ? `${label}, ${caption}` : label)}
      className={`min-h-[44px] flex-row items-center gap-2 self-start rounded-full border px-4 py-1 ${
        selected ? 'border-primary bg-primary-soft' : 'border-border bg-surface'
      } ${disabled ? 'opacity-50' : ''}`}>
      {icon !== undefined ? <Icon name={icon} size={16} color={selected ? 'primary' : 'textMuted'} /> : null}
      {leading}
      <View className="shrink">
        <AppText variant="callout" weight={selected ? 'semibold' : 'medium'} tone={selected ? 'primary' : 'default'}>
          {label}
        </AppText>
        {caption !== undefined ? (
          <AppText variant="caption" muted tabular>
            {caption}
          </AppText>
        ) : null}
      </View>
      {selected && role === 'checkbox' ? <Icon name="check" size={16} color="primary" /> : null}
    </PressableScale>
  );
}
