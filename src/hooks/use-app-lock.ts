// Owned by agent C. Face ID lock settings (Pro). The lock itself is <AppLockGate> at the root.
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
  return { enabled: false, available: true, kind: 'face_id', setEnabled: async () => 'unavailable' };
}
