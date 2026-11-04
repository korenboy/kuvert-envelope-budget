// The analytics client: typed API over one adapter, with the opt-out gate. Pure module (tested
// with the memory adapter). index.ts creates the app's single client at startup.
//
// Collection state:
// - 'pending' until the persisted "Share anonymous usage data" setting is applied: every call is
//   buffered (first MAX_BUFFER calls), so nothing is sent before the user's choice is known.
// - 'enabled': calls go straight to the adapter (the buffer is flushed when entering this state).
// - 'disabled': calls are dropped (the buffer too).
import type { AnalyticsAdapter, WireParams } from './adapter.ts';
import type { AnalyticsEvent, CrashKeys, ScreenName, UserProperties } from './events.ts';

export type CollectionState = 'pending' | 'enabled' | 'disabled';

export const MAX_BUFFER = 200;
/** Firebase limit for string param values. */
export const MAX_PARAM_STRING_LENGTH = 100;

export type AnalyticsClient = {
  readonly adapter: AnalyticsAdapter;
  track(event: AnalyticsEvent): void;
  trackScreen(name: ScreenName): void;
  setUserProperties(props: Partial<UserProperties>): void;
  setCrashKeys(keys: Partial<CrashKeys>): void;
  breadcrumb(message: string): void;
  recordError(error: unknown, code: string): void;
  setCollectionEnabled(enabled: boolean): Promise<void>;
  collectionState(): CollectionState;
  /**
   * If the setting has not been applied yet, falls back to the native SDK's persisted switch
   * (error boundary: the app may crash before the settings are read). No-op otherwise.
   */
  resolvePendingFromNative(): void;
};

/** Booleans → 'true' / 'false'; strings capped at 100 chars; non-finite numbers → 0. */
export function toWireParams(params: Record<string, unknown> | undefined): WireParams | undefined {
  if (params === undefined) return undefined;
  const out: WireParams = {};
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === 'boolean') out[key] = value ? 'true' : 'false';
    else if (typeof value === 'number') out[key] = Number.isFinite(value) ? value : 0;
    else if (typeof value === 'string') out[key] = value.slice(0, MAX_PARAM_STRING_LENGTH);
    // undefined / objects are never sent
  }
  return out;
}

const MAX_ERROR_MESSAGE_LENGTH = 300;

/**
 * The error sent to Crashlytics. Typed app errors (objects with a string `code`, e.g. DataError)
 * may describe user data in their message, so only the code is kept; the stack is kept minus
 * its first (message) line. Non-Error values become a generic Error (their content is not sent).
 */
export function toReportableError(error: unknown, code: string): Error {
  if (error instanceof Error) {
    const hasCode = typeof (error as { code?: unknown }).code === 'string';
    if (!hasCode) {
      if (error.message.length <= MAX_ERROR_MESSAGE_LENGTH) return error;
      const short = new Error(error.message.slice(0, MAX_ERROR_MESSAGE_LENGTH));
      short.name = error.name;
      short.stack = error.stack;
      return short;
    }
    const clean = new Error(code);
    clean.name = error.name;
    if (error.stack) {
      const frames = error.stack.split('\n').filter((line) => /^\s+at\s|@/.test(line));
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

export function createAnalyticsClient(adapter: AnalyticsAdapter): AnalyticsClient {
  let state: CollectionState = 'pending';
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

  return {
    adapter,
    track(event) {
      try {
        const params = 'params' in event ? toWireParams(event.params) : undefined;
        run(() => adapter.logEvent(event.name, params));
        if (event.name === 'purchase_success') {
          const { price, currency, product_id } = event.params;
          run(() => adapter.logPurchase({ value: price, currency, productId: product_id }));
        }
      } catch {
        // never throws
      }
    },
    trackScreen(name) {
      run(() => adapter.logScreenView(name));
      run(() => adapter.log(`screen ${name}`));
    },
    setUserProperties(props) {
      const out: Record<string, string> = {};
      for (const [k, v] of Object.entries(props)) if (typeof v === 'string') out[k] = v;
      if (Object.keys(out).length > 0) run(() => adapter.setUserProperties(out));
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
      if (!enabled) apply(false);
      try {
        await adapter.setCollectionEnabled(enabled);
      } catch {
        // keep going: the JS gate still applies
      }
      if (enabled) apply(true);
    },
    collectionState: () => state,
    resolvePendingFromNative() {
      if (state !== 'pending') return;
      let persisted: boolean | null = null;
      try {
        persisted = adapter.persistedCollectionEnabled();
      } catch {
        persisted = null;
      }
      if (persisted !== null) apply(persisted);
    },
  };
}
