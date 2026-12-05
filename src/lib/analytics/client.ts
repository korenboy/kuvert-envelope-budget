// The analytics client: typed API over one adapter, with the consent gate. Pure module (tested
// with the memory adapter). index.ts creates the app's single client at startup.
//
// Collection state (= the user's analytics consent, applied by AnalyticsBootstrap):
// - 'pending' until the persisted consent is known: calls are buffered (first MAX_BUFFER), so a
//   returning user who said yes loses no startup event, and nothing leaves before the choice is read.
// - 'enabled' (consent "accepted"): calls go to the adapter (the buffer is flushed on entering).
// - 'disabled' (consent "unset" or "declined"): calls are dropped, the buffer too. Nothing that
//   happened before a later "Allow" is ever sent.
// Every event goes through sanitizeEvent (schema.ts) first: unknown events are dropped, unknown
// properties and values removed.
import type { AnalyticsAdapter } from './adapter.ts';
import type { AnalyticsEvent, CrashKeys, ScreenName } from './events.ts';
import { sanitizeEvent, type WireParams } from './schema.ts';

export type CollectionState = 'pending' | 'enabled' | 'disabled';

export const MAX_BUFFER = 200;

export type AnalyticsClient = {
  readonly adapter: AnalyticsAdapter;
  track(event: AnalyticsEvent): void;
  /** screen_viewed {screen} + a Crashlytics breadcrumb. */
  trackScreen(name: ScreenName): void;
  setCrashKeys(keys: Partial<CrashKeys>): void;
  breadcrumb(message: string): void;
  recordError(error: unknown, code: string): void;
  setCollectionEnabled(enabled: boolean): Promise<void>;
  collectionState(): CollectionState;
  /**
   * JS startup, before consent is known: switches the native crash collection off without
   * deleting reports (an accepted user's unsent reports are kept; the persisted consent turns
   * collection back on). Shrinks the window in which a native "on" from an older version runs.
   */
  disableNativeAtStartup(): void;
  /**
   * Error boundary before the consent was applied: the native switch can only turn collection
   * OFF here. A native "on" (for example left by 1.0.0) is never treated as consent: the gate
   * stays pending and the error stays buffered until the real consent is applied.
   */
  resolvePendingFromNative(): void;
};

export type ClientOptions = {
  /** Development builds: told about every event that is NOT sent (no consent yet / declined). */
  onDropped?: (name: string, params: WireParams, state: CollectionState) => void;
};

const MAX_ERROR_MESSAGE_LENGTH = 300; // breadcrumb length

/**
 * The error sent to Crashlytics. An Error's message may describe user data (typed app errors and
 * plain ones alike), so only the code is kept; the stack is kept minus its first (message) line.
 * Non-Error values become a generic Error (their content is not sent).
 */
export function toReportableError(error: unknown, code: string): Error {
  if (error instanceof Error) {
    const clean = new Error(code);
    clean.name = error.name;
    if (error.stack) {
      const frames = error.stack.split('\n').filter((line) => /^\s+at\s/.test(line));
      clean.stack = [`${error.name}: ${code}`, ...frames].join('\n');
    }
    return clean;
  }
  return new Error(`${code} (non-Error thrown: ${typeof error})`);
}

function guard(fn: () => void | Promise<unknown>): void {
  try {
    const result = fn();
    if (result && typeof (result as Promise<unknown>).then === 'function') {
      (result as Promise<unknown>).then(undefined, () => {});
    }
  } catch {
    // analytics never breaks the app
  }
}

export function createAnalyticsClient(adapter: AnalyticsAdapter, options: ClientOptions = {}): AnalyticsClient {
  let state: CollectionState = 'pending';
  // Bumped by every setCollectionEnabled call: only the latest call may change the state.
  let generation = 0;
  let buffer: (() => void | Promise<unknown>)[] = [];

  const run = (op: () => void | Promise<unknown>) => {
    if (state === 'enabled') guard(op);
    else if (state === 'pending' && buffer.length < MAX_BUFFER) buffer.push(op);
  };

  const apply = (enabled: boolean) => {
    state = enabled ? 'enabled' : 'disabled';
    const pending = buffer;
    buffer = [];
    if (enabled) for (const op of pending) guard(op);
  };

  const track = (event: AnalyticsEvent) => {
    try {
      // Typed callers can only pass catalog events; the schema still guards at runtime.
      const clean = sanitizeEvent(event.name, 'params' in event ? event.params : undefined);
      if (clean === null) return;
      if (state === 'disabled') {
        options.onDropped?.(clean.name, clean.params, state);
        return;
      }
      run(() => adapter.logEvent(clean.name, clean.params));
    } catch {
      // never throws
    }
  };

  return {
    adapter,
    track,
    trackScreen(name) {
      track({ name: 'screen_viewed', params: { screen: name } });
      run(() => adapter.log(`screen ${name}`));
    },
    setCrashKeys(keys) {
      const out: Record<string, string> = {};
      for (const [k, v] of Object.entries(keys)) {
        if (typeof v === 'string') out[k] = v;
        else if (typeof v === 'boolean') out[k] = v ? 'true' : 'false';
      }
      if (Object.keys(out).length > 0) run(() => adapter.setCrashKeys(out));
    },
    breadcrumb(message) {
      run(() => adapter.log(message.slice(0, MAX_ERROR_MESSAGE_LENGTH)));
    },
    recordError(error, code) {
      try {
        const reportable = toReportableError(error, code);
        run(() => adapter.recordError(reportable, code));
      } catch {
        // never throws
      }
    },
    async setCollectionEnabled(enabled) {
      const mine = ++generation;
      if (!enabled) apply(false);
      try {
        await adapter.setCollectionEnabled(enabled);
      } catch {
        // keep going: the JS gate still applies
      }
      // A newer call (fast on -> off) wins: a late "on" must not re-open the gate.
      if (enabled && mine === generation) apply(true);
    },
    collectionState: () => state,
    disableNativeAtStartup() {
      guard(() => adapter.disableAtStartup());
    },
    resolvePendingFromNative() {
      if (state !== 'pending') return;
      let persisted: boolean | null = null;
      try {
        persisted = adapter.persistedCollectionEnabled();
      } catch {
        persisted = null;
      }
      if (persisted === false) apply(false);
    },
  };
}
