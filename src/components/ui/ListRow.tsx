import type { ReactNode } from 'react';
import { View, type AccessibilityActionEvent, type AccessibilityActionInfo, type AccessibilityRole, type AccessibilityState, type AccessibilityValue } from 'react-native';

import { AppText, type TextTone } from './AppText';
import { PressableScale } from './motion';
import { useTrackTap, type OptionalPress } from './screen-context';

export type ListRowProps = OptionalPress & {
  /** An IconTile or an emoji tile. */
  leading?: ReactNode;
  title: string;
  titleTone?: TextTone;
  /** A caption string (muted), or a row of small elements (badges, a fill bar). */
  subtitle?: ReactNode;
  /** An amount, a chevron Icon, a switch or a small button. */
  trailing?: ReactNode;
  /** A 1px divider above the row, inset past the leading slot. Pass it for every row but the first in a Card. */
  divider?: boolean;
  accessibilityRole?: AccessibilityRole;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  accessibilityState?: AccessibilityState;
  accessibilityValue?: AccessibilityValue;
  accessibilityActions?: readonly AccessibilityActionInfo[];
  onAccessibilityAction?: (event: AccessibilityActionEvent) => void;
};

// Leading slot (40pt) plus the row gap (12pt).
const DIVIDER_WITH_LEADING = 'start-[52px]';

/**
 * A list row of at least 56pt: leading, title, optional subtitle and trailing slots. With
 * onPress (+ analyticsId) the whole row is one pressable with press feedback that logs
 * button_tap. Text wraps at large Dynamic Type sizes; no fixed heights.
 */
export function ListRow({
  leading,
  title,
  titleTone = 'default',
  subtitle,
  trailing,
  divider = false,
  onPress,
  onLongPress,
  analyticsId,
  accessibilityRole,
  accessibilityLabel,
  accessibilityHint,
  accessibilityState,
  accessibilityValue,
  accessibilityActions,
  onAccessibilityAction,
}: ListRowProps) {
  const trackTap = useTrackTap();
  const content = (
    <>
      {leading}
      <View className="flex-1 justify-center gap-0.5">
        <AppText weight="medium" tone={titleTone}>
          {title}
        </AppText>
        {typeof subtitle === 'string' ? (
          <AppText variant="caption" muted>
            {subtitle}
          </AppText>
        ) : (
          subtitle
        )}
      </View>
      {trailing}
    </>
  );
  const rowClass = 'min-h-[56px] flex-row items-center gap-3 py-2';
  const a11y = {
    accessibilityLabel,
    accessibilityHint,
    accessibilityState,
    accessibilityValue,
    accessibilityActions,
    onAccessibilityAction,
  };

  return (
    <View>
      {divider ? (
        <View className={`absolute end-0 top-0 h-px bg-divider ${leading !== undefined ? DIVIDER_WITH_LEADING : 'start-0'}`} />
      ) : null}
      {onPress !== undefined ? (
        <PressableScale
          onPress={() => {
            trackTap(analyticsId);
            onPress();
          }}
          onLongPress={onLongPress}
          accessibilityRole={accessibilityRole ?? 'button'}
          {...a11y}
          className={rowClass}>
          {content}
        </PressableScale>
      ) : (
        <View accessible={accessibilityLabel !== undefined} accessibilityRole={accessibilityRole} {...a11y} className={rowClass}>
          {content}
        </View>
      )}
    </View>
  );
}
