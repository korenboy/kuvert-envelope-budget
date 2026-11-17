// Pure helpers for the PostHog adapter (no React Native imports, unit tested).
// Privacy: only params declared for the event in EVENT_PARAMS are sent, and never a name that
// could carry personal or financial data.
import type { WireParams } from './adapter.ts';
import { EVENT_PARAMS } from './event-params.ts';

/** Property names that must never reach PostHog, even if an event type ever declared them. */
export const FORBIDDEN_PROPERTY_NAMES = [
  'amount',
  'name',
  'envelope_name',
  'payee',
  'note',
  'notes',
  'date',
  'email',
  'text',
] as const;

/** Event sent to PostHog for a screen view. */
export const SCREEN_EVENT_NAME = 'screen_viewed';

/** Declared params of the event only; unknown events send no params. */
export function toPosthogProperties(
  eventName: string,
  params: WireParams | undefined,
): Record<string, string | number> | undefined {
  if (params === undefined) return undefined;
  const allowed: readonly string[] | undefined = (EVENT_PARAMS as Record<string, readonly string[]>)[eventName];
  if (allowed === undefined) return undefined;
  const out: Record<string, string | number> = {};
  for (const key of allowed) {
    if ((FORBIDDEN_PROPERTY_NAMES as readonly string[]).includes(key)) continue;
    const value = params[key];
    if (value !== undefined) out[key] = value;
  }
  return out;
}

/**
 * Properties attached to every PostHog event. Registered synchronously when the client is created,
 * so even the first event of the first launch carries them. 'dev' for development builds and
 * EXPO_PUBLIC_POSTHOG_IN_DEV runs, 'prod' for release builds.
 */
export function appSuperProperties(isDevelopment: boolean): { app: 'kuvert'; environment: 'dev' | 'prod' } {
  return { app: 'kuvert', environment: isDevelopment ? 'dev' : 'prod' };
}
