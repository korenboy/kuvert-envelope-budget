import type { ReactNode } from 'react';
import { View } from 'react-native';

import { AppText } from './AppText';

export type ScreenHeaderProps = {
  title: string;
  /** A caption line under the title. */
  subtitle?: string;
  /** Before the title (at the start), e.g. a back button. */
  leading?: ReactNode;
  /** At the end: an IconButton or a small Button. */
  trailing?: ReactNode;
};

/** The top of every tab: a display title, an optional caption and a trailing action. */
export function ScreenHeader({ title, subtitle, leading, trailing }: ScreenHeaderProps) {
  return (
    <View className="min-h-[44px] flex-row items-center gap-3">
      {leading}
      <View className="flex-1 gap-0.5">
        <AppText variant="display" accessibilityRole="header">
          {title}
        </AppText>
        {subtitle !== undefined ? (
          <AppText variant="caption" muted>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {trailing}
    </View>
  );
}
