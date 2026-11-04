import { View } from 'react-native';

import { AppText, IconButton, Touchable } from '@/components/ui';
import type { MonthGate } from '@/hooks/use-month-gate';
import { useT } from '@/hooks/use-t';

export type MonthHeaderProps = {
  gate: MonthGate;
  /** Prefix for the analytics ids (`home` → `home_month_prev`). */
  analyticsPrefix: string;
};

/** "‹ November 2026 ›" with the free-plan history gate; tapping the label returns to this month. */
export function MonthHeader({ gate, analyticsPrefix }: MonthHeaderProps) {
  const t = useT();
  return (
    <View className="flex-row items-center gap-2">
      <IconButton
        icon={gate.prevUnlocked ? 'chevron-back' : 'lock'}
        variant="soft"
        color={gate.prevUnlocked ? 'primary' : 'textMuted'}
        analyticsId={`${analyticsPrefix}_month_prev`}
        accessibilityLabel={t('common:month.previous')}
        accessibilityHint={gate.prevUnlocked ? undefined : t('common:month.previousLockedHint')}
        onPress={gate.goPrev}
      />
      <Touchable
        analyticsId={`${analyticsPrefix}_month_current`}
        onPress={gate.goToCurrent}
        disabled={gate.isCurrent}
        accessibilityRole="header"
        accessibilityLabel={gate.label}
        accessibilityHint={gate.isCurrent ? undefined : t('common:month.backToCurrentHint')}
        containerStyle={{ flex: 1 }}
        className="min-h-[44px] items-center justify-center">
        <AppText variant="headline" className="text-center">
          {gate.label}
        </AppText>
        {gate.isCurrent ? null : (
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
        onPress={gate.goNext}
      />
    </View>
  );
}
