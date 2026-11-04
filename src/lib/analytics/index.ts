// Analytics public API. STUB from P0.5 — agent C implements the adapters (firebase /
// console / memory), opt-out, user properties and Crashlytics behind these same exports.
// UI code imports only from '@/lib/analytics', never @react-native-firebase directly.
import type { AnalyticsEvent, CrashKeys, ScreenName, UserProperties } from './events.ts';

export type * from './events.ts';
export { EVENT_NAMES, ONBOARDING_STEPS, PAYWALL_SOURCES } from './events.ts';

/** Log one typed event. Never throws. */
export function track(event: AnalyticsEvent): void {
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    console.log('[analytics]', event.name, 'params' in event ? event.params : '');
  }
}

/** screen_view via logScreenView (screen_name = screen_class = name). Never throws. */
export function trackScreen(name: ScreenName): void {
  if (typeof __DEV__ !== 'undefined' && __DEV__) console.log('[analytics] screen_view', name);
}

export function setUserProperties(_props: Partial<UserProperties>): void {}

export function setCrashKeys(_keys: Partial<CrashKeys>): void {}

/** Crashlytics breadcrumb (no user data). */
export function breadcrumb(_message: string): void {}

/** Non-fatal error with a typed code (Crashlytics recordError). */
export function recordError(_error: unknown, _code: string): void {}

/**
 * Turns analytics + crash collection on/off for this run. Call with the persisted value
 * at startup before the first event. When turning off, the caller logs
 * settings_change {setting:'analytics', value:'off'} FIRST.
 */
export async function setCollectionEnabled(_enabled: boolean): Promise<void> {}
