import { View } from 'react-native';

import type { ColorToken } from '@/constants/theme';

import { AppText, type TextTone } from './AppText';
import { Icon } from './Icon';
import type { IconName } from './icon-names';

export type BadgeTone = 'neutral' | 'primary' | 'danger' | 'warning' | 'success';

export type BadgeProps = { label: string; tone?: BadgeTone; icon?: IconName };

const TONE: Record<BadgeTone, { box: string; text: TextTone; icon: ColorToken }> = {
  neutral: { box: 'bg-surface-muted', text: 'muted', icon: 'textMuted' },
  primary: { box: 'bg-primary-soft', text: 'primary', icon: 'primary' },
  danger: { box: 'bg-danger-soft', text: 'danger', icon: 'danger' },
  warning: { box: 'bg-warning-soft', text: 'warning', icon: 'warning' },
  // success on success-soft is only 4.26:1: text stays the body color, the icon carries the hue.
  success: { box: 'bg-success-soft', text: 'default', icon: 'success' },
};

/** A small status pill (e.g. "Overspent"). Always text, never color alone. */
export function Badge({ label, tone = 'neutral', icon }: BadgeProps) {
  return (
    <View className={`flex-row items-center gap-1 self-start rounded-full px-2 py-0.5 ${TONE[tone].box}`}>
      {icon !== undefined ? <Icon name={icon} size={12} color={TONE[tone].icon} /> : null}
      <AppText variant="caption" weight="semibold" tone={TONE[tone].text}>
        {label}
      </AppText>
    </View>
  );
}
