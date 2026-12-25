/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
  addDays,
  addMonths,
  addMonthsToDate,
  compareDates,
  compareMonths,
  daysBetween,
  daysInMonth,
  defaultDateForMonth,
  firstDayOfMonth,
  formatDateLabel,
  formatMonthLabel,
  gregorianLocale,
  isFutureDate,
  isLeapYear,
  isToday,
  isValidLocalDate,
  isValidYearMonth,
  lastDayOfMonth,
  localDateOf,
  localMonthOf,
  manualClock,
  monthOf,
  monthRangeBack,
  monthsBetween,
  systemClock,
  todayFrom,
} from './index.ts';

describe('months', () => {
  test('addMonths crosses year boundaries both ways', () => {
    assert.equal(addMonths('2026-01', -1), '2025-12');
    assert.equal(addMonths('2025-12', 1), '2026-01');
    assert.equal(addMonths('2026-11', 0), '2026-11');
    assert.equal(addMonths('2026-11', -23), '2024-12');
    assert.equal(addMonths('2026-11', 14), '2028-01');
    assert.equal(addMonths('0001-01', -1), '0000-12');
  });

  test('monthsBetween is the inverse of addMonths', () => {
    for (let n = -30; n <= 30; n += 1) assert.equal(monthsBetween('2026-11', addMonths('2026-11', n)), n);
    assert.equal(monthsBetween('2025-12', '2026-01'), 1);
  });

  test('compareMonths / compareDates', () => {
    assert.equal(compareMonths('2025-12', '2026-01'), -1);
    assert.equal(compareMonths('2026-01', '2026-01'), 0);
    assert.equal(compareMonths('2026-02', '2026-01'), 1);
    assert.equal(compareDates('2026-01-31', '2026-02-01'), -1);
    assert.equal(compareDates('2026-02-01', '2026-01-31'), 1);
  });

  test('daysInMonth incl. leap years', () => {
    assert.equal(daysInMonth('2026-01'), 31);
    assert.equal(daysInMonth('2026-02'), 28);
    assert.equal(daysInMonth('2028-02'), 29);
    assert.equal(daysInMonth('2100-02'), 28);
    assert.equal(daysInMonth('2000-02'), 29);
    assert.equal(daysInMonth('2026-04'), 30);
    assert.equal(isLeapYear(2028), true);
    assert.equal(isLeapYear(2026), false);
    assert.equal(lastDayOfMonth('2028-02'), '2028-02-29');
    assert.equal(lastDayOfMonth('2026-12'), '2026-12-31');
    assert.equal(firstDayOfMonth('2026-12'), '2026-12-01');
  });

  test('monthRangeBack is oldest first and crosses years', () => {
    assert.deepEqual(monthRangeBack('2026-01', 3), ['2025-11', '2025-12', '2026-01']);
    assert.deepEqual(monthRangeBack('2026-01', 0), []);
  });

  test('monthOf', () => {
    assert.equal(monthOf('2028-02-29'), '2028-02');
  });
});

describe('dates', () => {
  test('validation rejects impossible dates', () => {
    assert.equal(isValidLocalDate('2028-02-29'), true);
    assert.equal(isValidLocalDate('2026-02-29'), false);
    assert.equal(isValidLocalDate('2026-04-31'), false);
    assert.equal(isValidLocalDate('2026-12-31'), true);
    assert.equal(isValidLocalDate('2026-13-01'), false);
    assert.equal(isValidLocalDate('2026-00-10'), false);
    assert.equal(isValidLocalDate('2026-1-01'), false);
    assert.equal(isValidLocalDate('2026-01-01T00:00'), false);
    assert.equal(isValidLocalDate(20260101), false);
    assert.equal(isValidYearMonth('2026-12'), true);
    assert.equal(isValidYearMonth('2026-13'), false);
    assert.equal(isValidYearMonth('2026-1'), false);
    assert.equal(isValidYearMonth(null), false);
  });

  test('addDays / daysBetween across month, year and leap day (DST-agnostic)', () => {
    assert.equal(addDays('2026-01-31', 1), '2026-02-01');
    assert.equal(addDays('2026-12-31', 1), '2027-01-01');
    assert.equal(addDays('2028-02-28', 1), '2028-02-29');
    assert.equal(addDays('2028-02-29', 1), '2028-03-01');
    assert.equal(addDays('2026-03-01', -1), '2026-02-28');
    // US and EU DST switches: still whole days.
    assert.equal(daysBetween('2026-03-07', '2026-03-09'), 2);
    assert.equal(daysBetween('2026-10-24', '2026-10-26'), 2);
    assert.equal(daysBetween('2026-11-01', '2026-10-31'), -1);
    assert.equal(daysBetween('2028-01-01', '2029-01-01'), 366);
  });

  test('addMonthsToDate clamps the 31st and the leap day', () => {
    assert.equal(addMonthsToDate('2026-01-31', 1), '2026-02-28');
    assert.equal(addMonthsToDate('2028-01-31', 1), '2028-02-29');
    assert.equal(addMonthsToDate('2028-02-29', 12), '2029-02-28');
    assert.equal(addMonthsToDate('2026-03-31', -1), '2026-02-28');
    assert.equal(addMonthsToDate('2026-12-31', 1), '2027-01-31');
  });

  test('localDateOf uses local getters, not UTC', () => {
    const late = new Date(2026, 10, 4, 23, 59, 59);
    const early = new Date(2026, 10, 5, 0, 0, 1);
    assert.equal(localDateOf(late), '2026-11-04');
    assert.equal(localDateOf(early), '2026-11-05');
    assert.equal(localMonthOf(new Date(2026, 11, 31, 23, 59)), '2026-12');
    assert.equal(localMonthOf(new Date(2027, 0, 1, 0, 0)), '2027-01');
  });

  test('defaultDateForMonth', () => {
    assert.equal(defaultDateForMonth('2026-11', '2026-11-04'), '2026-11-04');
    assert.equal(defaultDateForMonth('2026-09', '2026-11-04'), '2026-09-30');
    assert.equal(defaultDateForMonth('2028-02', '2027-11-04'), '2028-02-01');
  });
});

describe('clocks', () => {
  test('systemClock agrees with local getters', () => {
    const clock = systemClock();
    const today = clock.today();
    assert.equal(isValidLocalDate(today), true);
    assert.equal(clock.currentMonth(), monthOf(today));
    assert.equal(todayFrom(clock), today);
  });

  test('manualClock: fixed today, strictly increasing now, advancing across months', () => {
    const clock = manualClock('2026-01-31');
    const a = clock.now();
    const b = clock.now();
    assert.ok(b > a);
    assert.equal(clock.currentMonth(), '2026-01');
    assert.equal(isToday('2026-01-31', clock), true);
    assert.equal(isFutureDate('2026-02-01', clock), true);
    clock.advanceDays(1);
    assert.equal(clock.today(), '2026-02-01');
    assert.equal(clock.currentMonth(), '2026-02');
    assert.ok(clock.now() > b);
  });
});

import { firstWeekday, leadingBlanks, weekdayOrder } from './week.ts';

describe('first day of the week', () => {
  test('the device calendar setting wins (expo-localization: 1 = Sunday ... 7 = Saturday)', () => {
    assert.equal(firstWeekday('en-US', 1), 0);
    assert.equal(firstWeekday('en-US', 2), 1);
    assert.equal(firstWeekday('en-US', 7), 6);
  });
  test('without a device setting the locale decides: en-US, fr-CA, zh-Hant (Taiwan) start on Sunday', () => {
    assert.equal(firstWeekday('en-US'), 0);
    assert.equal(firstWeekday('fr-CA'), 0);
    assert.equal(firstWeekday('zh-TW'), 0);
    assert.equal(firstWeekday('zh-Hant-TW'), 0);
  });
  test('Arabic follows its region: Saudi Arabia Sunday, Egypt Saturday', () => {
    assert.equal(firstWeekday('ar-SA'), 0);
    assert.equal(firstWeekday('ar-EG'), 6);
  });
  test('bad input falls back to Sunday', () => {
    assert.equal(firstWeekday('not a locale!!'), 0);
    assert.equal(firstWeekday('en-US', 99), 0);
    assert.equal(firstWeekday('en-US', null), 0);
  });
  test('weekday order and leading blanks', () => {
    assert.deepEqual(weekdayOrder(0), [0, 1, 2, 3, 4, 5, 6]);
    assert.deepEqual(weekdayOrder(6), [6, 0, 1, 2, 3, 4, 5]);
    assert.deepEqual(weekdayOrder(1), [1, 2, 3, 4, 5, 6, 0]);
    // A month starting on a Wednesday (3): 3 blanks in a Sunday week, 2 in a Monday week, 4 in a Saturday week.
    assert.equal(leadingBlanks(3, 0), 3);
    assert.equal(leadingBlanks(3, 1), 2);
    assert.equal(leadingBlanks(3, 6), 4);
    assert.equal(leadingBlanks(0, 1), 6);
  });
});

describe('date labels always use the Gregorian calendar', () => {
  test('gregorianLocale adds or replaces the calendar and keeps other extensions', () => {
    assert.equal(gregorianLocale(undefined), undefined);
    assert.equal(gregorianLocale('ar-SA'), 'ar-SA-u-ca-gregory');
    assert.equal(gregorianLocale('en-US-u-ca-buddhist'), 'en-US-u-ca-gregory');
    assert.equal(gregorianLocale('ar-SA-u-ca-islamic-umalqura-nu-latn'), 'ar-SA-u-ca-gregory-nu-latn');
    assert.equal(gregorianLocale('ar-SA-u-nu-latn'), 'ar-SA-u-ca-gregory-nu-latn');
  });
  test('Saudi Arabia and Thailand get the Gregorian month and year', () => {
    assert.equal(formatMonthLabel('2026-12', 'en-SA'), 'December 2026');
    assert.equal(formatMonthLabel('2026-12', 'en-TH'), 'December 2026');
    assert.match(formatMonthLabel('2026-12', 'ar-SA'), /ديسمبر/);
    assert.match(formatDateLabel('2026-12-26', 'en-SA', 2026), /Dec/);
  });
});
