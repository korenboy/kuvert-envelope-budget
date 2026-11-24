// Accept / decline of the analytics consent as one pure unit (no React), so the order of the
// steps is unit-tested. useAnalyticsConsent wires it to the settings and the analytics client.
import type { AnalyticsEvent, ConsentSource, EnvelopeCountBucket } from './events.ts';

export type ConsentDeps = {
  /** Applies the consent to PostHog + Crashlytics (analytics `setCollectionEnabled`). */
  setCollectionEnabled: (enabled: boolean) => Promise<void>;
  /** Persists the choice (settings `analyticsConsent`). */
  persist: (consent: 'accepted' | 'declined') => Promise<void>;
  track: (event: AnalyticsEvent) => void;
  /** Bucket of the current envelope count, for app_opened. */
  envelopeCountBucket: () => EnvelopeCountBucket;
};

export function createConsentActions(deps: ConsentDeps) {
  return {
    /**
     * Collection on, persist (rolled back when saving fails), then consent_accepted. On the first
     * launch one app_opened follows, so the first session is counted (it was dropped at startup,
     * before the choice).
     */
    async accept(source: ConsentSource): Promise<void> {
      await deps.setCollectionEnabled(true);
      try {
        await deps.persist('accepted');
      } catch (e) {
        await deps.setCollectionEnabled(false);
        throw e;
      }
      deps.track({ name: 'consent_accepted', params: { source } });
      if (source === 'first_launch') {
        deps.track({ name: 'app_opened', params: { envelope_count_bucket: deps.envelopeCountBucket() } });
      }
    },
    /**
     * Collection off FIRST (nothing more can leave while the write is in flight, and a failing
     * write cannot leave it on), then persist. A failed write still leaves it off for this run.
     */
    async decline(): Promise<void> {
      await deps.setCollectionEnabled(false);
      await deps.persist('declined');
    },
  };
}
