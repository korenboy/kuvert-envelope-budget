// The user's analytics consent ("Help improve Kuvert"): consent sheet on first launch and the
// Settings toggle "Share anonymous usage & crash data". One state for both (settings key
// analytics_consent: unset | accepted | declined). The steps live in lib/analytics/consent.ts.
// Accept: PostHog opt-in + Crashlytics on, persist, then consent_accepted {source}.
// Decline / withdraw: PostHog opt-out + reset and Crashlytics off + unsent reports deleted, then
// persist. Nothing is sent for a decline (no event exists for it).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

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
  /** True while a choice is being applied and saved (the Settings switch is disabled then). */
  busy: boolean;
  accept: (source: ConsentSource) => Promise<void>;
  decline: () => Promise<void>;
};

export function useAnalyticsConsent(): AnalyticsConsentState {
  const settings = useSettings();
  const envelopes = useEnvelopes();
  const persisted = settings.data?.analyticsConsent ?? null;
  // The newest requested value, shown until the stored value has caught up (the write finishes
  // before the settings reload does, so clearing it earlier would flicker back to the old value).
  const [pending, setPending] = useState<AnalyticsConsent | null>(null);
  // Actions of this instance that have not finished (the queue itself is shared app-wide).
  const [inFlight, setInFlight] = useState(0);
  const seqRef = useRef(0);
  // Set when the NEWEST action failed: then nothing is going to be stored, drop the optimistic value.
  const lastFailedRef = useRef(false);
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

  const run = useCallback(async (target: AnalyticsConsent, action: () => Promise<void>) => {
    const seq = ++seqRef.current;
    lastFailedRef.current = false;
    setPending(target);
    setInFlight((n) => n + 1);
    try {
      await action();
    } catch (e) {
      if (seq === seqRef.current) lastFailedRef.current = true;
      throw e;
    } finally {
      setInFlight((n) => n - 1);
    }
  }, []);

  const accept = useCallback((source: ConsentSource) => run('accepted', () => actions.accept(source)), [run, actions]);
  const decline = useCallback(() => run('declined', () => actions.decline()), [run, actions]);

  // Everything finished: drop the optimistic value once the stored one matches it (or the last
  // action failed, so it never will).
  useEffect(() => {
    if (inFlight === 0 && pending !== null && (persisted === pending || lastFailedRef.current)) {
      lastFailedRef.current = false;
      setPending(null);
    }
  }, [inFlight, pending, persisted]);

  const consent = pending ?? persisted;
  return { consent, enabled: consent === 'accepted', busy: pending !== null || inFlight > 0, accept, decline };
}
