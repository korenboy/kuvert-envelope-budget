// Owned by agent A. "Today" and the current month always come from the injected clock.
import type { LocalDate, YearMonth } from '@/lib/data';
import { useData } from '@/lib/data/DataProvider';

export function useToday(): LocalDate {
  return useData().clock.today();
}

export function useCurrentMonth(): YearMonth {
  return useData().clock.currentMonth();
}
