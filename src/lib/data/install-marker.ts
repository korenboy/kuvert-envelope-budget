// Founder marker (owner decision 2026-11-12, SPEC §2): v1.0 is free with every feature, and
// v1.1 adds Kuvert Pro. So v1.1 can grandfather the people who installed the free release, the
// first launch stores `founder` and `install_version` in the settings table, once. Pure module.
import type { Settings } from './types.ts';

/** First version that is not the free release. Installs before it are founders. */
export const FIRST_PAID_VERSION = '1.1.0';

/** App version as shown in the App Store: 1 to 3 dot-separated numbers ('1.0.0', '1.2'). */
const VERSION = /^\d{1,4}(\.\d{1,4}){0,2}$/;

export function isValidAppVersion(version: unknown): version is string {
  return typeof version === 'string' && VERSION.test(version);
}

/** Compares two valid app versions numerically (missing parts count as 0): <0, 0, >0. */
export function compareAppVersions(a: string, b: string): number {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

export type InstallMarker = { founder: boolean; installVersion: string };

/**
 * What to store on launch, or null when nothing should be written: the marker is already set
 * (it is never overwritten, so updating the app keeps the original install version and founder
 * status), or the running version is not a valid app version. `founder = true` alone also counts
 * as marked, so a lost or corrupt install_version can never turn a founder into a new install.
 */
export function installMarkerFor(current: Pick<Settings, 'installVersion' | 'founder'>, appVersion: string): InstallMarker | null {
  if (current.installVersion !== null || current.founder || !isValidAppVersion(appVersion)) return null;
  return { founder: compareAppVersions(appVersion, FIRST_PAID_VERSION) < 0, installVersion: appVersion };
}
