// The user's analytics consent ("Help improve Kuvert"): consent sheet on first launch and the
// Settings toggle "Share anonymous usage & crash data". One state for both (settings key
// analytics_consent: unset | accepted | declined).
// Accept: PostHog opt-in + Crashlytics on, persist, then consent_accepted {source}.
// Decline / withdraw: persist, then PostHog opt-out + reset and Crashlytics off + unsent reports
// deleted. Nothing is sent for a decline (no event exists for it).
import { useCallback, useState } from 'react';

import { setCollectionEnabled, track, type ConsentSource } from '@/lib/analytics';
import type { AnalyticsConsent } from '@/lib/data';

import { useSettings } from './use-settings';

export type AnalyticsConsentState = {
  /** null while the settings load. */
  consent: AnalyticsConsent | null;
  /** True only for 'accepted' (the Settings toggle). */
  enabled: boolean;
  accept: (source: ConsentSource) => Promise<void>;
  decline: () => Promise<void>;
};

export function useAnalyticsConsent(): AnalyticsConsentState {
  const settings = useSettings();
  const persisted = settings.data?.analyticsConsent ?? null;
  // Optimistic value while the write + reload are in flight.
  const [pending, setPending] = useState<AnalyticsConsent | null>(null);
  const set = settings.set;

  const accept = useCallback(
    async (source: ConsentSource) => {
      setPending('accepted');
      try {
        await setCollectionEnabled(true);
        try {
          await set('analyticsConsent', 'accepted');
        } catch (e) {
          await setCollectionEnabled(false);
          throw e;
        }
        track({ name: 'consent_accepted', params: { source } });
      } finally {
        setPending(null);
      }
    },
    [set],
  );

  const decline = useCallback(async () => {
    setPending('declined');
    try {
      await set('analyticsConsent', 'declined');
    } finally {
      // Off for this run even if saving failed (privacy first).
      await setCollectionEnabled(false);
      setPending(null);
    }
  }, [set]);

  const consent = pending ?? persisted;
  return { consent, enabled: consent === 'accepted', accept, decline };
}
