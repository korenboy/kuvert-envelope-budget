// The user's analytics consent ("Help improve Kuvert"): consent sheet on first launch and the
// Settings toggle "Share anonymous usage & crash data". One state for both (settings key
// analytics_consent: unset | accepted | declined). The steps live in lib/analytics/consent.ts.
// Accept: PostHog opt-in + Crashlytics on, persist, then consent_accepted {source}.
// Decline / withdraw: PostHog opt-out + reset and Crashlytics off + unsent reports deleted, then
// persist. Nothing is sent for a decline (no event exists for it).
import { useCallback, useMemo, useRef, useState } from 'react';

import { envelopeCountBucket, setCollectionEnabled, track, type ConsentSource } from '@/lib/analytics';
import { createConsentActions } from '@/lib/analytics/consent';
import type { AnalyticsConsent } from '@/lib/data';

import { useEnvelopes } from './use-envelopes';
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
  const envelopes = useEnvelopes();
  const persisted = settings.data?.analyticsConsent ?? null;
  // Optimistic value while the write + reload are in flight.
  const [pending, setPending] = useState<AnalyticsConsent | null>(null);
  const set = settings.set;
  const countRef = useRef(0);
  countRef.current = envelopes.data?.length ?? 0;

  const actions = useMemo(
    () =>
      createConsentActions({
        setCollectionEnabled,
        persist: (consent) => set('analyticsConsent', consent),
        track,
        envelopeCountBucket: () => envelopeCountBucket(countRef.current),
      }),
    [set],
  );

  const accept = useCallback(
    async (source: ConsentSource) => {
      setPending('accepted');
      try {
        await actions.accept(source);
      } finally {
        setPending(null);
      }
    },
    [actions],
  );

  const decline = useCallback(async () => {
    setPending('declined');
    try {
      await actions.decline();
    } finally {
      setPending(null);
    }
  }, [actions]);

  const consent = pending ?? persisted;
  return { consent, enabled: consent === 'accepted', accept, decline };
}
