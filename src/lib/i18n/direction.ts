// Layout direction (LTR / RTL) follows the UI language. React Native fixes the direction when the
// JS bundle starts, so a change needs a reload: we set the native flags, then reload once.
import { DevSettings, I18nManager } from 'react-native';

import { breadcrumb } from '@/lib/analytics';

import { isRtlLanguage } from './languages';

/**
 * Makes the native layout direction match `language`. Returns true when it had to change it
 * (the reload is already requested; the caller should render nothing important meanwhile).
 *
 * Both flags are set on purpose: `forceRTL(false)` alone would leave an Arabic/Hebrew device in RTL
 * while the UI is English (language not shipped yet), and a forced RTL from a pseudo-locale test
 * would survive in the native settings. On a normal device in a normal language this is a no-op.
 */
export function syncLayoutDirection(language: string): boolean {
  const wantRtl = isRtlLanguage(language);
  if (I18nManager.isRTL === wantRtl) return false;
  I18nManager.allowRTL(wantRtl);
  I18nManager.forceRTL(wantRtl);
  breadcrumb(`layout direction → ${wantRtl ? 'rtl' : 'ltr'}`);
  reloadApp();
  return true;
}

/**
 * Restarts the JS bundle. `DevSettings.reload` is a no-op in release builds: the direction then
 * applies on the next cold start, which is what happens anyway when iOS relaunches the app after
 * a language change. A reload without a dependency in release needs expo-updates (owner decision,
 * see docs/I18N.md).
 */
export function reloadApp(): void {
  DevSettings.reload();
}
