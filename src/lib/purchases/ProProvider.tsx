// Pro state + purchase / restore. Adapter, chosen once per process:
// - RevenueCat when iOS, `extra.appVariant !== 'development'` and EXPO_PUBLIC_REVENUECAT_IOS_KEY
//   is set;
// - mock in the development variant (no StoreKit on a Personal Team build) and in __DEV__ builds
//   without a key;
// - "unavailable" in a release production build without a key (never a free fake purchase).
// Fires every ANALYTICS §3.2 purchase/restore/offerings event exactly once, and records
// non-fatal purchase errors in Crashlytics.
import Constants from 'expo-constants';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { breadcrumb, recordError, track, type PaywallSource, type PurchaseErrorCode } from '@/lib/analytics';

import type { PurchasesAdapter } from './adapter';
import { createMockAdapter } from './mock';
import { createRevenueCatAdapter } from './revenuecat';
import { createUnavailableAdapter } from './unavailable';
import { PRODUCT_ID, type ProProduct, type ProState, type PurchaseOutcome, type RestoreOutcome } from './types';

const ProContext = createContext<ProState | null>(null);

let sharedAdapter: PurchasesAdapter | null = null;

function selectAdapter(): PurchasesAdapter {
  if (sharedAdapter) return sharedAdapter;
  const extra = Constants.expoConfig?.extra as { appVariant?: unknown } | undefined;
  // Must stay a literal `process.env.EXPO_PUBLIC_…` access so Metro inlines it.
  const apiKey = process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY;
  const useRevenueCat = Platform.OS === 'ios' && extra?.appVariant !== 'development' && !!apiKey;
  if (useRevenueCat && apiKey) {
    try {
      sharedAdapter = createRevenueCatAdapter(apiKey);
      return sharedAdapter;
    } catch (e) {
      recordError(e, 'purchase_configuration');
      sharedAdapter = createUnavailableAdapter();
      return sharedAdapter;
    }
  }
  const isDevelopmentVariant = extra?.appVariant === 'development';
  sharedAdapter = __DEV__ || isDevelopmentVariant ? createMockAdapter() : createUnavailableAdapter();
  return sharedAdapter;
}

export function ProProvider({ children, adapter: injected }: { children: ReactNode; adapter?: PurchasesAdapter }) {
  const [adapter] = useState<PurchasesAdapter>(() => injected ?? selectAdapter());
  const [isPro, setIsPro] = useState(false);
  const [loading, setLoading] = useState(true);
  const [product, setProduct] = useState<ProProduct | null>(null);
  const [productError, setProductError] = useState<PurchaseErrorCode | null>(null);

  const productRef = useRef<ProProduct | null>(null);
  useEffect(() => {
    productRef.current = product;
  }, [product]);
  const ready = useRef<Promise<void> | null>(null);
  const purchaseInFlight = useRef<Promise<PurchaseOutcome> | null>(null);
  const restoreInFlight = useRef<Promise<RestoreOutcome> | null>(null);
  const productLoad = useRef<Promise<void> | null>(null);
  const mounted = useRef(true);

  const ensureReady = useCallback(() => {
    ready.current ??= adapter.init();
    return ready.current;
  }, [adapter]);

  const reloadProduct = useCallback(() => {
    if (productLoad.current) return productLoad.current;
    const run = (async () => {
      setProductError(null);
      try {
        await ensureReady();
      } catch (e) {
        recordError(e, 'purchase_configuration');
        track({ name: 'offerings_load_fail', params: { error_code: 'configuration' } });
        if (mounted.current) setProductError('configuration');
        return;
      }
      const r = await adapter.getProduct();
      if (!mounted.current) return;
      if (r.status === 'ok') {
        setProduct(r.product);
      } else {
        track({ name: 'offerings_load_fail', params: { error_code: r.code } });
        recordError(r.cause, `purchase_${r.code}`);
        setProductError(r.code);
      }
    })().finally(() => {
      productLoad.current = null;
    });
    productLoad.current = run;
    return run;
  }, [adapter, ensureReady]);

  useEffect(() => {
    mounted.current = true;
    let unsubscribe: (() => void) | null = null;
    void (async () => {
      try {
        await ensureReady();
      } catch (e) {
        recordError(e, 'purchase_configuration');
        if (mounted.current) setLoading(false);
        return;
      }
      if (!mounted.current) return;
      try {
        unsubscribe = adapter.subscribe((pro) => {
          if (mounted.current) setIsPro(pro);
        });
      } catch (e) {
        recordError(e, 'purchase_configuration');
      }
      const status = await adapter.getProStatus();
      if (!mounted.current) return;
      if (status.status === 'ok') setIsPro(status.isPro);
      else recordError(status.cause, `purchase_${status.code}`);
      setLoading(false);
    })();
    void reloadProduct();
    return () => {
      mounted.current = false;
      unsubscribe?.();
    };
  }, [adapter, ensureReady, reloadProduct]);

  const purchase = useCallback(
    (source: PaywallSource): Promise<PurchaseOutcome> => {
      if (purchaseInFlight.current) return purchaseInFlight.current;
      const run = (async (): Promise<PurchaseOutcome> => {
        const productId = productRef.current?.productId ?? PRODUCT_ID;
        track({ name: 'purchase_start', params: { source, product_id: productId } });
        breadcrumb('purchase start');
        let r: Awaited<ReturnType<PurchasesAdapter['purchase']>>;
        try {
          await ensureReady();
          r = await adapter.purchase();
        } catch (e) {
          r = { status: 'failed', code: 'unknown', cause: e };
        }
        switch (r.status) {
          case 'success':
            setIsPro(true);
            setProduct(r.product);
            track({
              name: 'purchase_success',
              params: { source, product_id: r.product.productId, price: r.product.price, currency: r.product.currencyCode },
            });
            return { status: 'success' };
          case 'cancelled':
            track({ name: 'purchase_cancel', params: { source, product_id: productId } });
            return { status: 'cancelled' };
          case 'pending':
            track({ name: 'purchase_pending', params: { source, product_id: productId } });
            return { status: 'pending' };
          case 'failed':
            track({ name: 'purchase_fail', params: { source, product_id: productId, error_code: r.code } });
            recordError(r.cause, `purchase_${r.code}`);
            return { status: 'failed', code: r.code };
        }
      })().finally(() => {
        purchaseInFlight.current = null;
      });
      purchaseInFlight.current = run;
      return run;
    },
    [adapter, ensureReady],
  );

  const restore = useCallback(
    (source: PaywallSource): Promise<RestoreOutcome> => {
      if (restoreInFlight.current) return restoreInFlight.current;
      const run = (async (): Promise<RestoreOutcome> => {
        track({ name: 'restore_start', params: { source } });
        breadcrumb('restore start');
        let r: Awaited<ReturnType<PurchasesAdapter['restore']>>;
        try {
          await ensureReady();
          r = await adapter.restore();
        } catch (e) {
          r = { status: 'failed', code: 'unknown', cause: e };
        }
        switch (r.status) {
          case 'restored':
            setIsPro(true);
            track({ name: 'restore_success', params: { source, had_pro: true } });
            return { status: 'restored', isPro: true };
          case 'nothing_to_restore':
            track({ name: 'restore_success', params: { source, had_pro: false } });
            return { status: 'nothing_to_restore', isPro: false };
          case 'failed':
            track({ name: 'restore_fail', params: { source, error_code: r.code } });
            recordError(r.cause, `purchase_${r.code}`);
            return { status: 'failed', code: r.code };
        }
      })().finally(() => {
        restoreInFlight.current = null;
      });
      restoreInFlight.current = run;
      return run;
    },
    [adapter, ensureReady],
  );

  const setMockPro = useMemo(() => {
    const set = adapter.setMockPro;
    if (!__DEV__ || adapter.kind !== 'mock' || !set) return null;
    return (pro: boolean) => {
      set(pro);
      setIsPro(pro);
    };
  }, [adapter]);

  const value = useMemo<ProState>(
    () => ({
      isPro,
      loading,
      product,
      productError,
      adapter: adapter.kind,
      purchase,
      restore,
      reloadProduct,
      setMockPro,
    }),
    [isPro, loading, product, productError, adapter.kind, purchase, restore, reloadProduct, setMockPro],
  );
  return <ProContext.Provider value={value}>{children}</ProContext.Provider>;
}

export function useProContext(): ProState {
  const value = useContext(ProContext);
  if (value === null) throw new Error('usePro must be used inside <ProProvider>');
  return value;
}
