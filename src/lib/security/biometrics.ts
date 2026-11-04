// expo-local-authentication wrappers (SDK 58). Device passcode fallback is always allowed so a
// user whose Face ID stops working is never locked out.
import * as LocalAuthentication from 'expo-local-authentication';

export type LockKind = 'face_id' | 'touch_id' | 'passcode';

export type BiometricStatus = {
  /** Face ID / Touch ID hardware present and enrolled. */
  biometricsAvailable: boolean;
  /** Something can authenticate the owner: biometrics or at least a device passcode. */
  canAuthenticate: boolean;
  kind: LockKind;
};

export type AuthResult = 'success' | 'cancelled' | 'failed' | 'unavailable';

export async function getBiometricStatus(): Promise<BiometricStatus> {
  try {
    const [hasHardware, enrolled, types, level] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
      LocalAuthentication.supportedAuthenticationTypesAsync(),
      LocalAuthentication.getEnrolledLevelAsync(),
    ]);
    const biometricsAvailable = hasHardware && enrolled;
    const kind: LockKind = !biometricsAvailable
      ? 'passcode'
      : types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)
        ? 'face_id'
        : types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)
          ? 'touch_id'
          : 'passcode';
    const passcodeSet = level !== LocalAuthentication.SecurityLevel.NONE;
    return { biometricsAvailable, canAuthenticate: biometricsAvailable || passcodeSet, kind };
  } catch {
    return { biometricsAvailable: false, canAuthenticate: false, kind: 'passcode' };
  }
}

/** Face ID / Touch ID, falling back to the device passcode. */
export async function authenticate(promptMessage: string, cancelLabel: string): Promise<AuthResult> {
  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage,
      cancelLabel,
      disableDeviceFallback: false,
    });
    if (result.success) return 'success';
    switch (result.error) {
      case 'user_cancel':
      case 'system_cancel':
      case 'app_cancel':
        return 'cancelled';
      case 'not_enrolled':
      case 'not_available':
      case 'passcode_not_set':
        return 'unavailable';
      default:
        return 'failed';
    }
  } catch {
    return 'failed';
  }
}
