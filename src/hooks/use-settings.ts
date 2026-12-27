// Owned by agent A. Persisted settings.
import { FALLBACK_CURRENCY } from '@/constants/currencies';
import { deviceCurrency } from '@/lib/i18n';
import { useCallback } from 'react';

import type { SettingKey, Settings, SettingsRepository } from '@/lib/data';
import { useData } from '@/lib/data/DataProvider';

import { useAsyncData, type AsyncState } from './use-async-data';

export function useSettings(): AsyncState<Settings> & {
  set: <K extends SettingKey>(key: K, value: Settings[K]) => Promise<void>;
  /** Onboarding finish, one SQL transaction (see SettingsRepository.completeOnboarding). */
  completeOnboarding: SettingsRepository['completeOnboarding'];
} {
  const { settings } = useData();
  const state = useAsyncData(() => settings.get(), ['settings'], [settings]);
  const set = useCallback(<K extends SettingKey>(key: K, value: Settings[K]) => settings.set(key, value), [settings]);
  return { ...state, set, completeOnboarding: settings.completeOnboarding };
}

/** The budget currency (USD until onboarding picks one). */
export function useCurrency(): string {
  return useSettings().data?.currency ?? deviceCurrency() ?? FALLBACK_CURRENCY;
}
