// RevenueCat adapter (react-native-purchases 10.x). Entitlement `pro`, product
// `kuvert_pro_lifetime`, offering `default` (fallbacks: current offering, then any offering with a
// package for the product). The SDK is required lazily so the mock adapter never loads it.
import type {
  CustomerInfo,
  CustomerInfoUpdateListener,
  PurchasesOfferings,
  PurchasesPackage,
} from 'react-native-purchases';

import type { AdapterFailure, PurchasesAdapter } from './adapter';
import { mapPurchasesError } from './error-mapping';
import { ENTITLEMENT_ID, OFFERING_ID, PRODUCT_ID, type ProProduct } from './types';

type PurchasesModule = typeof import('react-native-purchases');

let configured = false;

function failed(error: unknown): AdapterFailure {
  const mapped = mapPurchasesError(error);
  // cancelled / pending never happen outside purchase(); report them as unknown failures.
  return { status: 'failed', code: mapped.kind === 'failed' ? mapped.code : 'unknown', cause: error };
}

function hasPro(info: CustomerInfo): boolean {
  return info.entitlements.active[ENTITLEMENT_ID]?.isActive === true;
}

function toProduct(pkg: PurchasesPackage): ProProduct {
  const p = pkg.product;
  return { productId: p.identifier, priceString: p.priceString, price: p.price, currencyCode: p.currencyCode };
}

/** The Pro package: offering `default` → current offering → any offering containing the product. */
export function findProPackage(offerings: PurchasesOfferings): PurchasesPackage | null {
  const pick = (pkgs: readonly PurchasesPackage[] | undefined) =>
    pkgs?.find((p) => p.product.identifier === PRODUCT_ID) ?? null;
  const preferred = [offerings.all[OFFERING_ID], offerings.current].filter((o) => o != null);
  for (const offering of preferred) {
    const pkg = pick(offering.availablePackages) ?? offering.lifetime;
    if (pkg) return pkg;
  }
  for (const offering of Object.values(offerings.all)) {
    const pkg = pick(offering.availablePackages);
    if (pkg) return pkg;
  }
  return null;
}

export function createRevenueCatAdapter(apiKey: string): PurchasesAdapter {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mod = require('react-native-purchases') as PurchasesModule;
  const Purchases = mod.default;
  let cachedPackage: PurchasesPackage | null = null;

  const loadPackage = async (): Promise<{ status: 'ok'; pkg: PurchasesPackage } | AdapterFailure> => {
    try {
      const offerings = await Purchases.getOfferings();
      const pkg = findProPackage(offerings);
      if (!pkg) return { status: 'failed', code: 'offerings_empty', cause: new Error('offerings_empty') };
      cachedPackage = pkg;
      return { status: 'ok', pkg };
    } catch (e) {
      return failed(e);
    }
  };

  return {
    kind: 'revenuecat',
    init: async () => {
      if (configured) return;
      if (__DEV__) void Purchases.setLogLevel(mod.LOG_LEVEL.WARN).catch(() => {});
      Purchases.configure({ apiKey });
      configured = true;
    },
    getProStatus: async () => {
      try {
        return { status: 'ok', isPro: hasPro(await Purchases.getCustomerInfo()) };
      } catch (e) {
        return failed(e);
      }
    },
    getProduct: async () => {
      const r = await loadPackage();
      return r.status === 'ok' ? { status: 'ok', product: toProduct(r.pkg) } : r;
    },
    purchase: async () => {
      let pkg = cachedPackage;
      if (!pkg) {
        const r = await loadPackage();
        if (r.status !== 'ok') return r;
        pkg = r.pkg;
      }
      try {
        const { customerInfo } = await Purchases.purchasePackage(pkg);
        if (!hasPro(customerInfo)) {
          // Paid, but the entitlement is not attached to the product in the dashboard.
          return { status: 'failed', code: 'configuration', cause: new Error('entitlement_not_active_after_purchase') };
        }
        return { status: 'success', product: toProduct(pkg) };
      } catch (e) {
        const mapped = mapPurchasesError(e);
        if (mapped.kind === 'cancelled') return { status: 'cancelled' };
        if (mapped.kind === 'pending') return { status: 'pending' };
        return { status: 'failed', code: mapped.code, cause: e };
      }
    },
    restore: async () => {
      try {
        const info = await Purchases.restorePurchases();
        return hasPro(info) ? { status: 'restored' } : { status: 'nothing_to_restore' };
      } catch (e) {
        return failed(e);
      }
    },
    subscribe: (listener) => {
      const onUpdate: CustomerInfoUpdateListener = (info) => listener(hasPro(info));
      Purchases.addCustomerInfoUpdateListener(onUpdate);
      return () => {
        Purchases.removeCustomerInfoUpdateListener(onUpdate);
      };
    },
  };
}
