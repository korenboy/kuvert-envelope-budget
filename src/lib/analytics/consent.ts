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

type Kind = 'accept' | 'decline';

// ONE queue for the whole app, shared by every createConsentActions call (every hook instance:
// the consent screen, the Settings tab, a remounted tab). Actions run strictly one after another:
// a fast off -> on must not interleave the collection switch and the saved value (that left
// "declined" saved with collection on, or the reverse). A failed action does not block the next.
let tail: Promise<unknown> = Promise.resolve();
// The newest queued action that has not finished yet. A repeat of the same choice (double tap)
// joins it instead of running again, so consent_accepted is never sent twice for one choice.
let latest: { kind: Kind; promise: Promise<void> } | null = null;

function enqueue(kind: Kind, fn: () => Promise<void>): Promise<void> {
  if (latest !== null && latest.kind === kind) return latest.promise;
  const promise = tail.then(fn);
  const entry = { kind, promise };
  latest = entry;
  tail = promise.catch(() => {});
  const clear = () => {
    if (latest === entry) latest = null;
  };
  promise.then(clear, clear);
  return promise;
}

export function createConsentActions(deps: ConsentDeps) {
  /**
   * Collection on, persist (rolled back when saving fails), then consent_accepted. On the first
   * launch one app_opened follows, so the first session is counted (it was dropped at startup,
   * before the choice).
   */
  const acceptNow = async (source: ConsentSource): Promise<void> => {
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
  };

  /**
   * Collection off FIRST (nothing more can leave while the write is in flight, and a failing
   * write cannot leave it on), then persist. A failed write still leaves it off for this run.
   */
  const declineNow = async (): Promise<void> => {
    await deps.setCollectionEnabled(false);
    await deps.persist('declined');
  };

  return {
    accept: (source: ConsentSource): Promise<void> => enqueue('accept', () => acceptNow(source)),
    decline: (): Promise<void> => enqueue('decline', declineNow),
  };
}
