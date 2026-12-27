import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { AppText, Button, IconButton, Touchable } from '@/components/ui';
import { useT } from '@/hooks/use-t';
import type { LocalDate, YearMonth } from '@/lib/data';
import { deviceFirstWeekday, deviceLocaleTag, joinClauses } from '@/lib/i18n';
import { addDays, addMonths, dateFromLocal, daysInMonth, firstWeekday, formatMonthLabel, gregorianLocale, leadingBlanks, monthOf, weekdayOrder } from '@/lib/time';

export type DateFieldProps = {
  value: LocalDate;
  onChange: (date: LocalDate) => void;
  today: LocalDate;
  analyticsPrefix: string;
};

/**
 * Date picker without extra dependencies: previous/next day arrows around the label, a
 * "Today" shortcut and an expandable month calendar.
 */
export function DateField({ value, onChange, today, analyticsPrefix }: DateFieldProps) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const locale = deviceLocaleTag();
  const yesterday = addDays(today, -1);
  const long = new Intl.DateTimeFormat(gregorianLocale(locale), { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(dateFromLocal(value));
  const label = value === today ? t('transactions:date.today') : value === yesterday ? t('transactions:date.yesterday') : long;

  return (
    <View className="gap-2">
      <AppText variant="caption" weight="medium" muted>
        {t('transactions:date.label')}
      </AppText>
      <View className="flex-row items-center gap-2 rounded-md border border-border bg-surface px-1">
        <IconButton
          icon="chevron-back"
          variant="plain"
          color="primary"
          analyticsId={`${analyticsPrefix}_date_prev`}
          accessibilityLabel={t('transactions:date.previousDay')}
          onPress={() => onChange(addDays(value, -1))}
        />
        <Touchable
          analyticsId={`${analyticsPrefix}_date_calendar`}
          onPress={() => setOpen((o) => !o)}
          accessibilityLabel={joinClauses([t('transactions:date.label'), long])}
          accessibilityHint={t('transactions:date.calendarHint')}
          accessibilityState={{ expanded: open }}
          containerStyle={{ flex: 1 }}
          className="min-h-[44px] items-center justify-center py-1">
          <AppText weight="semibold" className="text-center">
            {label}
          </AppText>
        </Touchable>
        <IconButton
          icon="chevron-forward"
          variant="plain"
          color="primary"
          analyticsId={`${analyticsPrefix}_date_next`}
          accessibilityLabel={t('transactions:date.nextDay')}
          onPress={() => onChange(addDays(value, 1))}
        />
      </View>
      {value !== today ? (
        <Button
          title={t('transactions:date.today')}
          size="sm"
          variant="ghost"
          icon="calendar"
          analyticsId={`${analyticsPrefix}_date_today`}
          onPress={() => onChange(today)}
        />
      ) : null}
      {open ? (
        <CalendarGrid
          value={value}
          today={today}
          analyticsPrefix={analyticsPrefix}
          onPick={(date) => {
            onChange(date);
            setOpen(false);
          }}
        />
      ) : null}
    </View>
  );
}

type CalendarGridProps = { value: LocalDate; today: LocalDate; onPick: (date: LocalDate) => void; analyticsPrefix: string };

/** A month grid (weeks start on the day the device/locale says), 44pt day cells. */
function CalendarGrid({ value, today, onPick, analyticsPrefix }: CalendarGridProps) {
  const t = useT();
  const locale = deviceLocaleTag();
  const [month, setMonth] = useState<YearMonth>(monthOf(value));
  const weekStart = firstWeekday(locale, deviceFirstWeekday());
  const weekdays = useMemo(() => {
    const fmt = new Intl.DateTimeFormat(gregorianLocale(locale), { weekday: 'narrow' });
    const longFmt = new Intl.DateTimeFormat(gregorianLocale(locale), { weekday: 'long' });
    // 2026-11-01 is a Sunday (index 0), so day 1 + index is that weekday.
    return weekdayOrder(weekStart).map((index) => {
      const d = new Date(2026, 10, 1 + index, 12);
      return { short: fmt.format(d), long: longFmt.format(d) };
    });
  }, [locale, weekStart]);
  const dayNumber = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const first = leadingBlanks(dateFromLocal(`${month}-01`).getDay(), weekStart);
  const count = daysInMonth(month);
  const cells: (number | null)[] = [...Array.from({ length: first }, () => null), ...Array.from({ length: count }, (_, i) => i + 1)];
  while (cells.length % 7 !== 0) cells.push(null);
  const dayFmt = new Intl.DateTimeFormat(gregorianLocale(locale), { weekday: 'long', month: 'long', day: 'numeric' });

  return (
    <View className="gap-2 rounded-md border border-border bg-surface p-2">
      <View className="flex-row items-center">
        <IconButton
          icon="chevron-back"
          variant="plain"
          analyticsId={`${analyticsPrefix}_calendar_prev`}
          accessibilityLabel={t('common:month.previous')}
          onPress={() => setMonth((m) => addMonths(m, -1))}
        />
        <AppText weight="semibold" accessibilityRole="header" className="flex-1 text-center">
          {formatMonthLabel(month, locale)}
        </AppText>
        <IconButton
          icon="chevron-forward"
          variant="plain"
          analyticsId={`${analyticsPrefix}_calendar_next`}
          accessibilityLabel={t('common:month.next')}
          onPress={() => setMonth((m) => addMonths(m, 1))}
        />
      </View>
      <View className="flex-row" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {weekdays.map((w) => (
          <AppText key={w.long} variant="caption" muted className="flex-1 text-center" maxFontSizeMultiplier={1.4}>
            {w.short}
          </AppText>
        ))}
      </View>
      {Array.from({ length: cells.length / 7 }, (_, row) => (
        <View key={row} className="flex-row">
          {cells.slice(row * 7, row * 7 + 7).map((day, col) => {
            if (day === null) return <View key={`e${col}`} className="h-11 flex-1" />;
            const date = `${month}-${String(day).padStart(2, '0')}`;
            const selected = date === value;
            const isToday = date === today;
            return (
              <Touchable
                key={date}
                analyticsId={`${analyticsPrefix}_calendar_day`}
                onPress={() => onPick(date)}
                accessibilityLabel={dayFmt.format(dateFromLocal(date))}
                accessibilityState={{ selected }}
                containerStyle={{ flex: 1 }}
                className={`h-11 items-center justify-center rounded-full ${selected ? 'bg-primary' : isToday ? 'bg-primary-soft' : ''}`}>
                <AppText
                  variant="callout"
                  tabular
                  weight={selected || isToday ? 'semibold' : 'regular'}
                  tone={selected ? 'onPrimary' : isToday ? 'primary' : 'default'}
                  maxFontSizeMultiplier={1.4}>
                  {dayNumber.format(day)}
                </AppText>
              </Touchable>
            );
          })}
        </View>
      ))}
    </View>
  );
}
