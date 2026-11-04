import { View } from 'react-native';

import { AppText } from './AppText';
import { Icon } from './Icon';

export type ProBadgeProps = {
  /** The text, e.g. "Pro". */
  label: string;
  /** Locked features look muted; unlocked ones use the primary color. */
  locked?: boolean;
};

/** A small pill that marks a Pro feature. Always text, never color alone. */
export function ProBadge({ label, locked = false }: ProBadgeProps) {
  return (
    <View
      accessible
      accessibilityLabel={label}
      className={`flex-row items-center gap-1 self-start rounded-full border px-2 py-0.5 ${
        locked ? 'border-border bg-background' : 'border-primary bg-primary-soft'
      }`}>
      <Icon name={locked ? 'lock' : 'sparkles'} size={12} color={locked ? 'textMuted' : 'primary'} />
      <AppText variant="caption" weight="semibold" tone={locked ? 'muted' : 'primary'}>
        {label}
      </AppText>
    </View>
  );
}
