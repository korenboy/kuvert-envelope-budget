// Analytics adapter interface + the pure adapters (memory, console, no-op). Pure module: the
// PostHog and Firebase adapters live in posthog.ts / firebase.ts and are only loaded when configured.
import type { WireParams } from './schema.ts';

export type { WireParams };

export type AdapterKind = 'posthog' | 'firebase' | 'console' | 'memory' | 'noop';

/**
 * One backend (PostHog, Firebase Crashlytics, console, memory). Calls may throw or reject: the
 * client guards them. The client only calls logEvent / setCrashKeys / log / recordError while
 * consent is accepted, with params already sanitized by schema.ts.
 */
export interface AnalyticsAdapter {
  readonly kind: AdapterKind;
  logEvent(name: string, params: WireParams): void | Promise<unknown>;
  /** Crashlytics custom keys. */
  setCrashKeys(keys: Record<string, string>): void | Promise<unknown>;
  /** Crashlytics breadcrumb. */
  log(message: string): void | Promise<unknown>;
  /** Crashlytics non-fatal. */
  recordError(error: Error, code: string): void | Promise<unknown>;
  /**
   * Consent switch. true: PostHog opt-in (+ super properties), Crashlytics collection on.
   * false: PostHog opt-out + reset, Crashlytics collection off + unsent reports deleted.
   */
  setCollectionEnabled(enabled: boolean): void | Promise<unknown>;
  /**
   * Startup, consent not known yet: turn native collection off WITHOUT deleting anything. The
   * persisted consent (applied right after) turns it on again for "accepted".
   */
  disableAtStartup(): void | Promise<unknown>;
  /**
   * The collection switch persisted by the native SDK from the last run, or null when unknown.
   * Used only when an error happens before the settings were read.
   */
  persistedCollectionEnabled(): boolean | null;
}

export type MemoryCall =
  | { type: 'event'; name: string; params: WireParams }
  | { type: 'crash_keys'; keys: Record<string, string> }
  | { type: 'log'; message: string }
  | { type: 'error'; error: Error; code: string }
  | { type: 'collection'; enabled: boolean }
  | { type: 'startup_off' };

export type MemoryAdapter = AnalyticsAdapter & {
  readonly calls: MemoryCall[];
  /** Names of the logged events, in order. */
  eventNames(): string[];
  clear(): void;
};

/** Records every call (tests, dev gallery). */
export function createMemoryAdapter(options?: { persistedCollectionEnabled?: boolean | null }): MemoryAdapter {
  const calls: MemoryCall[] = [];
  return {
    kind: 'memory',
    calls,
    eventNames: () => calls.flatMap((c) => (c.type === 'event' ? [c.name] : [])),
    clear: () => {
      calls.length = 0;
    },
    logEvent: (name, params) => {
      calls.push({ type: 'event', name, params });
    },
    setCrashKeys: (keys) => {
      calls.push({ type: 'crash_keys', keys });
    },
    log: (message) => {
      calls.push({ type: 'log', message });
    },
    recordError: (error, code) => {
      calls.push({ type: 'error', error, code });
    },
    setCollectionEnabled: (enabled) => {
      calls.push({ type: 'collection', enabled });
    },
    disableAtStartup: () => {
      calls.push({ type: 'startup_off' });
    },
    persistedCollectionEnabled: () => options?.persistedCollectionEnabled ?? null,
  };
}

/** Logs to the console (development builds). */
export function createConsoleAdapter(): AnalyticsAdapter {
  const out = (...args: unknown[]) => console.log('[analytics]', ...args);
  return {
    kind: 'console',
    logEvent: (name, params) => out('send', name, params),
    setCrashKeys: (k) => out('crash keys', k),
    log: (m) => out('breadcrumb', m),
    recordError: (e, code) => console.warn('[analytics] recordError', code, e),
    setCollectionEnabled: (enabled) => out('collection', enabled ? 'on' : 'off'),
    disableAtStartup: () => out('collection', 'off (startup)'),
    persistedCollectionEnabled: () => null,
  };
}

/** Does nothing (release builds without a backend). */
export function createNoopAdapter(): AnalyticsAdapter {
  const noop = () => {};
  return {
    kind: 'noop',
    logEvent: noop,
    setCrashKeys: noop,
    log: noop,
    recordError: noop,
    setCollectionEnabled: noop,
    disableAtStartup: noop,
    persistedCollectionEnabled: () => null,
  };
}

/** Sends every call to all adapters (PostHog + Crashlytics + console in development builds). */
export function combineAdapters(primary: AnalyticsAdapter, ...others: AnalyticsAdapter[]): AnalyticsAdapter {
  const all = [primary, ...others];
  const each =
    <A extends unknown[]>(pick: (a: AnalyticsAdapter) => (...args: A) => void | Promise<unknown>) =>
    (...args: A) => {
      for (const a of all) {
        try {
          const r = pick(a).apply(a, args);
          if (r && typeof r.then === 'function') r.then(undefined, () => {});
        } catch {
          // one adapter failing must not stop the others
        }
      }
    };
  return {
    kind: primary.kind,
    logEvent: each((a) => a.logEvent),
    setCrashKeys: each((a) => a.setCrashKeys),
    log: each((a) => a.log),
    recordError: each((a) => a.recordError),
    // Awaited by the client before it flushes its buffer: wait for every adapter.
    setCollectionEnabled: (enabled) =>
      Promise.allSettled(
        all.map(async (a) => {
          await a.setCollectionEnabled(enabled);
        }),
      ),
    disableAtStartup: each((a) => a.disableAtStartup),
    // First adapter that knows its persisted switch wins.
    persistedCollectionEnabled: () => {
      for (const a of all) {
        try {
          const value = a.persistedCollectionEnabled();
          if (value !== null) return value;
        } catch {
          // ignore
        }
      }
      return null;
    },
  };
}
