// Face ID lock (Pro). When `faceIdEnabled` and Pro: locks on cold start and when the app comes
// back after ≥ LOCK_AFTER_BACKGROUND_MS in the background. The lock screen (screen name
// `lock_screen`) prompts automatically and logs face_id_unlock {success}.
// Never locks anyone out: no Pro (refund) → no lock; nothing can authenticate (no biometrics
// and no passcode) → unlocks; the device passcode is always accepted as a fallback.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Modal, StyleSheet, View, type AppStateStatus } from 'react-native';

import { BrandMark } from '@/components/brand';
import { LOCK_AFTER_BACKGROUND_MS } from '@/constants/app';
import { usePro } from '@/hooks/use-pro';
import { useSettings } from '@/hooks/use-settings';
import { breadcrumb, track, trackScreen } from '@/lib/analytics';

import { authenticate, getBiometricStatus, type LockKind } from './biometrics';
import { LockScreen, useLockStrings } from './LockScreen';

export function AppLockGate({ children }: { children: ReactNode }) {
  const settings = useSettings();
  const pro = usePro();
  const strings = useLockStrings();

  const settingsKnown = settings.data !== undefined || settings.error !== null;
  const enabled = settings.data?.faceIdEnabled === true;
  // While Pro is still loading, a user who turned the lock on stays locked; a refund unlocks.
  const lockApplies = enabled && (pro.isPro || pro.loading);

  const [decided, setDecided] = useState(false);
  const [locked, setLocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [kind, setKind] = useState<LockKind>('face_id');
  const [activeTick, setActiveTick] = useState(0);

  const lockAppliesRef = useRef(lockApplies);
  const backgroundAt = useRef<number | null>(null);
  const prompted = useRef(false);
  const authenticating = useRef(false);

  useEffect(() => {
    lockAppliesRef.current = lockApplies;
    if (!lockApplies) setLocked(false);
  }, [lockApplies]);

  // Cold start: decide once the settings are known.
  useEffect(() => {
    if (decided || !settingsKnown) return;
    setDecided(true);
    if (lockApplies) {
      prompted.current = false;
      setLocked(true);
    }
  }, [decided, settingsKnown, lockApplies]);

  useEffect(() => {
    const onChange = (next: AppStateStatus) => {
      if (next === 'background') {
        backgroundAt.current = Date.now();
      } else if (next === 'active') {
        const since = backgroundAt.current;
        backgroundAt.current = null;
        if (lockAppliesRef.current && since !== null && Date.now() - since >= LOCK_AFTER_BACKGROUND_MS) {
          prompted.current = false;
          setLocked(true);
        } else if (since !== null) {
          // Came back from the background while still locked: prompt again.
          prompted.current = false;
        }
        setActiveTick((n) => n + 1);
      }
    };
    const sub = AppState.addEventListener('change', onChange);
    return () => sub.remove();
  }, []);

  const unlock = useCallback(async () => {
    if (authenticating.current) return;
    authenticating.current = true;
    setBusy(true);
    try {
      const status = await getBiometricStatus();
      setKind(status.kind);
      if (!status.canAuthenticate) {
        breadcrumb('lock: nothing can authenticate, unlocking');
        setLocked(false);
        return;
      }
      const result = await authenticate(strings.prompt, strings.cancel);
      if (result === 'unavailable') {
        breadcrumb('lock: authentication unavailable, unlocking');
        setLocked(false);
        return;
      }
      track({ name: 'face_id_unlock', params: { success: result === 'success' } });
      if (result === 'success') setLocked(false);
    } finally {
      authenticating.current = false;
      setBusy(false);
    }
  }, [strings.prompt, strings.cancel]);

  // Auto-prompt when the lock screen appears (and again after returning from the background).
  useEffect(() => {
    if (!locked || prompted.current || AppState.currentState !== 'active') return;
    prompted.current = true;
    trackScreen('lock_screen');
    void unlock();
  }, [locked, activeTick, unlock]);

  const covered = !decided || locked;

  return (
    <View style={styles.fill}>
      <View
        style={styles.fill}
        accessibilityElementsHidden={covered}
        importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'}>
        {children}
      </View>
      {covered ? (
        // In-tree cover: instant, hides the app before the decision and under the lock modal.
        <View style={StyleSheet.absoluteFill} className="items-center justify-center bg-background">
          <BrandMark size={88} />
        </View>
      ) : null}
      {/* A Modal also covers native modals (paywall, sheets) presented above the root view. */}
      <Modal visible={locked} animationType="fade" onRequestClose={() => {}} statusBarTranslucent>
        <LockScreen onUnlock={() => void unlock()} busy={busy} kind={kind} />
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
