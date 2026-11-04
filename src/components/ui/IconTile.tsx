import { View } from 'react-native';

import type { ColorToken } from '@/constants/theme';

import { AppText } from './AppText';
import { Icon } from './Icon';
import type { IconName } from './icon-names';

export type IconTileTone = 'neutral' | 'primary' | 'danger' | 'accent';

export type IconTileProps = { tone?: IconTileTone } & ({ icon: IconName; emoji?: undefined } | { emoji: string; icon?: undefined });

const TONE: Record<IconTileTone, { bg: string; fg: ColorToken }> = {
  neutral: { bg: 'bg-surface-muted', fg: 'text' },
  primary: { bg: 'bg-primary-soft', fg: 'primary' },
  danger: { bg: 'bg-danger-soft', fg: 'danger' },
  accent: { bg: 'bg-accent-soft', fg: 'text' },
};

/** A 40pt rounded tile with an icon or an envelope emoji (content), decorative. */
export function IconTile({ icon, emoji, tone = 'neutral' }: IconTileProps) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className={`h-10 w-10 items-center justify-center rounded-sm ${TONE[tone].bg}`}>
      {icon !== undefined ? (
        <Icon name={icon} size={20} color={TONE[tone].fg} />
      ) : (
        <AppText variant="headline" maxFontSizeMultiplier={1.3}>
          {emoji}
        </AppText>
      )}
    </View>
  );
}
