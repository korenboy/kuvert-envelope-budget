// Owned by agent A. "Today" and the current month always come from the injected clock.
// They re-read the clock when the app returns to the foreground and at local midnight, so a
// screen left open overnight moves to the new day / month.
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import type { Clock, LocalDate, YearMonth } from '@/lib/data';
import { useData } from '@/lib/data/DataProvider';

/** Milliseconds until the next local midnight (+1 s margin), capped to stay timer-friendly. */
function msUntilNextMidnight(nowMs: number): number {
  const now = new Date(nowMs);
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
  return Math.min(Math.max(next.getTime() - nowMs, 1000), 6 * 60 * 60 * 1000);
}

function useClockValue<T extends string>(read: (clock: Clock) => T): T {
  const { clock } = useData();
  const [value, setValue] = useState<T>(() => read(clock));

  useEffect(() => {
    const refresh = () => setValue(read(clock));
    refresh();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      timer = setTimeout(() => {
        refresh();
        schedule();
      }, msUntilNextMidnight(clock.now()));
    };
    schedule();
    const sub = AppState.addEventListener('change', (status) => {
      if (status === 'active') refresh();
    });
    return () => {
      if (timer !== undefined) clearTimeout(timer);
      sub.remove();
    };
    // `read` is one of the two module-level readers below (stable).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clock]);

  return value;
}

const readToday = (clock: Clock): LocalDate => clock.today();
const readMonth = (clock: Clock): YearMonth => clock.currentMonth();

export function useToday(): LocalDate {
  return useClockValue(readToday);
}

export function useCurrentMonth(): YearMonth {
  return useClockValue(readMonth);
}
