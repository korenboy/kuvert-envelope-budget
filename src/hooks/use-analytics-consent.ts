// Owned by agent C. "Share anonymous usage data" toggle (analytics + crash reports).
// Off: logs settings_change {analytics, off} FIRST, then persists and disables collection.
// On: enables collection, persists, then logs settings_change {analytics, on}.
import { useCallback, useState } from 'react';

import { setCollectionEnabled, track } from '@/lib/analytics';

import { useSettings } from './use-settings';

export function useAnalyticsConsent(): { enabled: boolean; setEnabled: (enabled: boolean) => Promise<void> } {
  const settings = useSettings();
  const persisted = settings.data?.analyticsEnabled ?? true;
  // Optimistic value while the write + reload are in flight.
  const [pending, setPending] = useState<boolean | null>(null);
  const set = settings.set;

  const setEnabled = useCallback(
    async (enabled: boolean) => {
      setPending(enabled);
      try {
        if (enabled) {
          await setCollectionEnabled(true);
          try {
            await set('analyticsEnabled', true);
          } catch (e) {
            await setCollectionEnabled(false);
            throw e;
          }
          track({ name: 'settings_change', params: { setting: 'analytics', value: 'on' } });
        } else {
          track({ name: 'settings_change', params: { setting: 'analytics', value: 'off' } });
          try {
            await set('analyticsEnabled', false);
          } finally {
            // Off for this run even if saving failed (privacy first).
            await setCollectionEnabled(false);
          }
        }
      } finally {
        setPending(null);
      }
    },
    [set],
  );

  return { enabled: pending ?? persisted, setEnabled };
}
