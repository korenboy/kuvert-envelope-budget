// First day of the week. Pure (no React Native imports): the device's own setting is passed in by the caller.

/** 0 = Sunday ... 6 = Saturday, the numbering of Date#getDay. */
export type WeekdayIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/**
 * The weekday a calendar week starts on. Order of preference:
 * 1. the device's calendar setting (`expo-localization` getCalendars()[0].firstWeekday: 1 = Sunday ... 7 = Saturday),
 *    which also reflects a choice the user made in iOS Settings;
 * 2. the locale's own rule (Intl.Locale weekInfo, ISO numbering 1 = Monday ... 7 = Sunday), where the engine has it;
 * 3. Sunday.
 */
export function firstWeekday(locale: string, calendarFirstWeekday?: number | null): WeekdayIndex {
  if (calendarFirstWeekday !== undefined && calendarFirstWeekday !== null && Number.isInteger(calendarFirstWeekday)) {
    if (calendarFirstWeekday >= 1 && calendarFirstWeekday <= 7) return ((calendarFirstWeekday - 1) % 7) as WeekdayIndex;
  }
  try {
    const intlLocale = new Intl.Locale(locale) as Intl.Locale & { getWeekInfo?: () => { firstDay: number }; weekInfo?: { firstDay: number } };
    const info = intlLocale.getWeekInfo?.() ?? intlLocale.weekInfo;
    if (info !== undefined && info.firstDay >= 1 && info.firstDay <= 7) return (info.firstDay % 7) as WeekdayIndex;
  } catch {
    // Unknown locale or no Intl.Locale: use the fallback.
  }
  return 0;
}

/** The seven weekday indexes in display order for a week that starts on `first`. */
export function weekdayOrder(first: WeekdayIndex): WeekdayIndex[] {
  return Array.from({ length: 7 }, (_, i) => ((first + i) % 7) as WeekdayIndex);
}

/** Empty cells before day 1 of a month whose first day is `dayOfWeek` (Date#getDay), in a week starting on `first`. */
export function leadingBlanks(dayOfWeek: number, first: WeekdayIndex): number {
  return (dayOfWeek - first + 7) % 7;
}
