// Owned by agent A. Persisted settings.
import { useCallback } from 'react';

import type { SettingKey, Settings } from '@/lib/data';
import { useData } from '@/lib/data/DataProvider';

import { useAsyncData, type AsyncState } from './use-async-data';

export function useSettings(): AsyncState<Settings> & {
  set: <K extends SettingKey>(key: K, value: Settings[K]) => Promise<void>;
} {
  const { settings } = useData();
  const state = useAsyncData(() => settings.get(), ['settings'], [settings]);
  const set = useCallback(<K extends SettingKey>(key: K, value: Settings[K]) => settings.set(key, value), [settings]);
  return { ...state, set };
}

/** The budget currency (USD until onboarding picks one). */
export function useCurrency(): string {
  return useSettings().data?.currency ?? 'USD';
}
