// Owned by agent C. Face ID lock settings. The lock itself is <AppLockGate> at the root.
// Saving the setting may reject with a DataError (show it with useReportError().alertThrown).
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { track } from '@/lib/analytics';
import { authenticate, getBiometricStatus, type BiometricStatus } from '@/lib/security/biometrics';
import { useLockStrings } from '@/lib/security/LockScreen';

import { useSettings } from './use-settings';

export type SetAppLockResult = 'enabled' | 'disabled' | 'unavailable' | 'failed' | 'cancelled';

export function useAppLock(): {
  enabled: boolean;
  /** Biometrics hardware present and enrolled. */
  available: boolean;
  /** 'face_id' | 'touch_id' | 'passcode' — for the row label. */
  kind: 'face_id' | 'touch_id' | 'passcode';
  /** Enabling asks for authentication first; persists face_id_enabled; logs settings_change. */
  setEnabled: (enabled: boolean) => Promise<SetAppLockResult>;
} {
  const settings = useSettings();
  const strings = useLockStrings();
  const [status, setStatus] = useState<BiometricStatus>({ biometricsAvailable: true, canAuthenticate: true, kind: 'face_id' });

  // Re-check when the app becomes active (the user may have set up Face ID meanwhile).
  useEffect(() => {
    let alive = true;
    const refresh = () => {
      void getBiometricStatus().then((s) => {
        if (alive) setStatus(s);
      });
    };
    refresh();
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') refresh();
    });
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);

  const set = settings.set;
  const setEnabled = useCallback(
    async (enabled: boolean): Promise<SetAppLockResult> => {
      if (!enabled) {
        await set('faceIdEnabled', false);
        track({ name: 'setting_changed', params: { setting: 'face_id', value: false } });
        return 'disabled';
      }
      const current = await getBiometricStatus();
      setStatus(current);
      if (!current.canAuthenticate) return 'unavailable';
      const result = await authenticate(strings.enablePrompt, strings.cancel);
      if (result !== 'success') return result;
      await set('faceIdEnabled', true);
      track({ name: 'setting_changed', params: { setting: 'face_id', value: true } });
      track({ name: 'feature_used', params: { feature: 'face_id_lock' } });
      return 'enabled';
    },
    [set, strings.enablePrompt, strings.cancel],
  );

  return {
    enabled: settings.data?.faceIdEnabled === true,
    available: status.biometricsAvailable,
    kind: status.kind,
    setEnabled,
  };
}
