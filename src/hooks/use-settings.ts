// Owned by agent A. Persisted settings.
import type { SettingKey, Settings } from '@/lib/data';
import { useData } from '@/lib/data/DataProvider';

import { useAsyncData, type AsyncState } from './use-async-data';

export function useSettings(): AsyncState<Settings> & {
  set: <K extends SettingKey>(key: K, value: Settings[K]) => Promise<void>;
} {
  const { settings } = useData();
  const state = useAsyncData(() => settings.get(), ['settings'], [settings]);
  return { ...state, set: (key, value) => settings.set(key, value) };
}

/** The budget currency (USD until onboarding picks one). */
export function useCurrency(): string {
  return useSettings().data?.currency ?? 'USD';
}
