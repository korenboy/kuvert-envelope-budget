// Full-screen paywall modal (SPEC §4.8), route /paywall?source=…  Screen name `paywall`.
// paywall_view on mount, paywall_close on leave; purchase/restore events come from ProProvider.
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';

import { PaywallBenefits } from '@/components/paywall/PaywallBenefits';
import { PaywallHeader } from '@/components/paywall/PaywallHeader';
import { PaywallThanks } from '@/components/paywall/PaywallThanks';
import { PurchasePanel } from '@/components/paywall/PurchasePanel';
import { usePaywallT } from '@/components/paywall/use-paywall-t';
import { IconButton, Screen, ScreenScroll } from '@/components/ui';
import { PRIVACY_POLICY_URL, TERMS_OF_USE_URL } from '@/constants/app';
import { usePro } from '@/hooks/use-pro';
import { errorMessageKey } from '@/hooks/use-t';
import { PAYWALL_SOURCES, recordError, track, type PaywallSource } from '@/lib/analytics';
import type { AppErrorCode } from '@/lib/errors';
import { success as hapticSuccess, warning as hapticWarning } from '@/lib/haptics';

function parseSource(value: string | string[] | undefined): PaywallSource {
  const v = Array.isArray(value) ? value[0] : value;
  return (PAYWALL_SOURCES as readonly string[]).includes(v ?? '') ? (v as PaywallSource) : 'settings';
}

export default function Paywall() {
  const t = usePaywallT();
  const params = useLocalSearchParams<{ source?: string }>();
  const [source] = useState<PaywallSource>(() => parseSource(params.source));
  const pro = usePro();

  const [busy, setBusy] = useState<'purchase' | 'restore' | 'reload' | null>(null);
  const [pending, setPending] = useState(false);
  const [errorCode, setErrorCode] = useState<AppErrorCode | null>(null);

  const openedAt = useRef(Date.now());
  const viewLogged = useRef(false);
  const priceLoadedAtOpen = useRef(pro.product !== null);

  // paywall_view once on open; paywall_close once when the screen goes away (any path).
  useEffect(() => {
    if (!viewLogged.current) {
      viewLogged.current = true;
      track({ name: 'paywall_view', params: { source, price_loaded: priceLoadedAtOpen.current } });
    }
    const opened = openedAt.current;
    return () => {
      track({ name: 'paywall_close', params: { source, time_on_screen_ms: Date.now() - opened } });
    };
  }, [source]);

  // A stale offerings failure from launch: try again when the paywall opens.
  const { reloadProduct } = pro;
  const retriedOnOpen = useRef(false);
  useEffect(() => {
    if (retriedOnOpen.current || pro.productError === null || pro.isPro) return;
    retriedOnOpen.current = true;
    void reloadProduct();
  }, [pro.productError, pro.isPro, reloadProduct]);

  const productErrorCode: AppErrorCode | null = pro.productError !== null ? `purchase_${pro.productError}` : null;

  // error_shown whenever a new error message appears (recordError is done where it happened).
  const shown = errorCode ?? (pro.product === null ? productErrorCode : null);
  useEffect(() => {
    if (shown === null) return;
    track({ name: 'error_shown', params: { code: shown, screen_name: 'paywall' } });
    AccessibilityInfo.announceForAccessibility(t(errorMessageKey(shown)));
  }, [shown, t]);

  const close = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, []);

  const onPurchase = useCallback(async () => {
    setErrorCode(null);
    setPending(false);
    setBusy('purchase');
    try {
      const outcome = await pro.purchase(source);
      if (outcome.status === 'success') hapticSuccess();
      else if (outcome.status === 'pending') setPending(true);
      else if (outcome.status === 'failed') {
        hapticWarning();
        setErrorCode(`purchase_${outcome.code}`);
      }
    } finally {
      setBusy(null);
    }
  }, [pro, source]);

  const onRestore = useCallback(async () => {
    setErrorCode(null);
    setBusy('restore');
    try {
      const outcome = await pro.restore(source);
      if (outcome.status === 'restored') hapticSuccess();
      else if (outcome.status === 'nothing_to_restore') {
        recordError(new Error('restore_nothing'), 'restore_nothing');
        setErrorCode('restore_nothing');
      } else {
        hapticWarning();
        setErrorCode(`purchase_${outcome.code}`);
      }
    } finally {
      setBusy(null);
    }
  }, [pro, source]);

  const onRetryProduct = useCallback(async () => {
    setBusy('reload');
    try {
      await reloadProduct();
    } finally {
      setBusy(null);
    }
  }, [reloadProduct]);

  const openLink = useCallback(async (url: string) => {
    try {
      await WebBrowser.openBrowserAsync(url);
    } catch (e) {
      recordError(e, 'link_failed');
      setErrorCode('link_failed');
    }
  }, []);

  const onPrivacy = useCallback(() => {
    track({ name: 'privacy_policy_open', params: { source: 'paywall' } });
    void openLink(PRIVACY_POLICY_URL);
  }, [openLink]);

  const onTerms = useCallback(() => {
    track({ name: 'terms_open', params: { source: 'paywall' } });
    void openLink(TERMS_OF_USE_URL);
  }, [openLink]);

  return (
    <Screen screenName="paywall" edges={['top', 'bottom']}>
      <View className="flex-row justify-end">
        <IconButton icon="x" analyticsId="paywall_close" accessibilityLabel={t('paywall:close')} onPress={close} />
      </View>
      {pro.isPro ? (
        <PaywallThanks onDone={close} />
      ) : (
        <>
          <ScreenScroll>
            <PaywallHeader />
            <PaywallBenefits />
          </ScreenScroll>
          <View className="pb-2">
            <PurchasePanel
              product={pro.product}
              productErrorCode={pro.product === null ? productErrorCode : null}
              busy={busy}
              pending={pending}
              errorCode={errorCode}
              onPurchase={() => void onPurchase()}
              onRestore={() => void onRestore()}
              onRetryProduct={() => void onRetryProduct()}
              onPrivacy={onPrivacy}
              onTerms={onTerms}
            />
          </View>
        </>
      )}
    </Screen>
  );
}
