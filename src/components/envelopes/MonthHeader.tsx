import { View } from 'react-native';

import { AppText, IconButton, Touchable } from '@/components/ui';
import type { MonthNav } from '@/hooks/use-month-nav';
import { useT } from '@/hooks/use-t';

export type MonthHeaderProps = {
  nav: MonthNav;
  /** Prefix for the analytics ids (`home` → `home_month_prev`). */
  analyticsPrefix: string;
};

/** "‹ November 2026 ›"; tapping the label returns to this month. */
export function MonthHeader({ nav, analyticsPrefix }: MonthHeaderProps) {
  const t = useT();
  return (
    <View className="flex-row items-center gap-2">
      <IconButton
        icon="chevron-back"
        variant="soft"
        color="primary"
        analyticsId={`${analyticsPrefix}_month_prev`}
        accessibilityLabel={t('common:month.previous')}
        onPress={nav.goPrev}
      />
      <Touchable
        analyticsId={`${analyticsPrefix}_month_current`}
        onPress={nav.goToCurrent}
        disabled={nav.isCurrent}
        accessibilityRole="header"
        accessibilityLabel={nav.label}
        accessibilityHint={nav.isCurrent ? undefined : t('common:month.backToCurrentHint')}
        containerStyle={{ flex: 1 }}
        className="min-h-[44px] items-center justify-center">
        <AppText variant="headline" className="text-center">
          {nav.label}
        </AppText>
        {nav.isCurrent ? null : (
          <AppText variant="caption" tone="primary" className="text-center">
            {t('common:month.backToCurrent')}
          </AppText>
        )}
      </Touchable>
      <IconButton
        icon="chevron-forward"
        variant="soft"
        color="primary"
        analyticsId={`${analyticsPrefix}_month_next`}
        accessibilityLabel={t('common:month.next')}
        onPress={nav.goNext}
      />
    </View>
  );
}
