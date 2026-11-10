import type { ReactNode } from 'react';
import { View } from 'react-native';

import { light } from '@/lib/haptics';

import { AppText } from './AppText';
import { Card } from './Card';
import { IconTile } from './IconTile';
import type { IconName } from './icon-names';
import { ListRow } from './ListRow';
import { ToggleSwitch } from './Toggle';

export type SettingsSectionProps = {
  /** The caption header above the card. */
  title?: string;
  /** A caption under the card. */
  footer?: string;
  children: ReactNode;
};

/** A settings group: a caption header, a Card of rows (ListRows) and an optional caption under it. */
export function SettingsSection({ title, footer, children }: SettingsSectionProps) {
  return (
    <View className="gap-2">
      {title !== undefined ? (
        <AppText variant="caption" weight="semibold" muted accessibilityRole="header" className="px-1 uppercase">
          {title}
        </AppText>
      ) : null}
      <Card className="py-1">{children}</Card>
      {footer !== undefined ? (
        <AppText variant="caption" muted className="px-1">
          {footer}
        </AppText>
      ) : null}
    </View>
  );
}

export type SwitchRowProps = {
  icon: IconName;
  title: string;
  hint?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  /** Stable snake_case id logged with button_tap. Required. */
  analyticsId: string;
  divider?: boolean;
  disabled?: boolean;
  /** Extra content next to the title (e.g. a ProBadge). */
  badge?: ReactNode;
  /** VoiceOver label when it should say more than the title (e.g. a Pro badge). */
  accessibilityLabel?: string;
};

/** A ListRow with a neutral IconTile and an on/off switch; the whole row toggles. */
export function SwitchRow({
  icon,
  title,
  hint,
  value,
  onValueChange,
  analyticsId,
  divider = false,
  disabled = false,
  badge,
  accessibilityLabel,
}: SwitchRowProps) {
  const subtitle =
    badge !== undefined || hint !== undefined ? (
      <View className="gap-1">
        {hint !== undefined ? (
          <AppText variant="caption" muted>
            {hint}
          </AppText>
        ) : null}
        {badge}
      </View>
    ) : undefined;
  if (disabled) {
    return (
      <ListRow
        divider={divider}
        leading={<IconTile icon={icon} />}
        title={title}
        subtitle={subtitle}
        trailing={<ToggleSwitch value={value} />}
        accessibilityRole="switch"
        accessibilityLabel={accessibilityLabel ?? title}
        accessibilityState={{ checked: value, disabled: true }}
      />
    );
  }
  return (
    <ListRow
      divider={divider}
      leading={<IconTile icon={icon} />}
      title={title}
      subtitle={subtitle}
      trailing={<ToggleSwitch value={value} />}
      analyticsId={analyticsId}
      onPress={() => {
        light();
        onValueChange(!value);
      }}
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityHint={hint}
      accessibilityState={{ checked: value }}
    />
  );
}
