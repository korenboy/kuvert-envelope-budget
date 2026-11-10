// Purchases contract (lead). Agent C implements the RevenueCat + mock adapters and the
// ProProvider/usePro behind these types.
import type { PaywallSource, PurchaseErrorCode } from '../analytics/events.ts';

export const ENTITLEMENT_ID = 'pro';
export const PRODUCT_ID = 'kuvert_pro_lifetime';
export const OFFERING_ID = 'default';

export type ProProduct = {
  productId: string;
  /** Localized price from the store, e.g. "$14.99". Never hard-code a price. */
  priceString: string;
  /** Numeric price (for purchase_success.price). */
  price: number;
  currencyCode: string;
};

export type PurchaseOutcome =
  | { status: 'success' }
  | { status: 'cancelled' }
  | { status: 'pending' }
  | { status: 'failed'; code: PurchaseErrorCode };

export type RestoreOutcome =
  | { status: 'restored'; isPro: true }
  | { status: 'nothing_to_restore'; isPro: false }
  | { status: 'failed'; code: PurchaseErrorCode };

export type ProState = {
  /** Owns the `pro` entitlement (or mock Pro in development). */
  isPro: boolean;
  /** True until the first customer-info check finishes. */
  loading: boolean;
  /** null while loading or when offerings failed. */
  product: ProProduct | null;
  productError: PurchaseErrorCode | null;
  /** 'revenuecat' or 'mock' (development variant / no API key). */
  adapter: 'revenuecat' | 'mock' | 'unavailable';
  /** Logs purchase_* events itself. */
  purchase(source: PaywallSource): Promise<PurchaseOutcome>;
  /** Logs restore_* events itself. */
  restore(source: PaywallSource): Promise<RestoreOutcome>;
  reloadProduct(): Promise<void>;
  /** Dev only (mock adapter): flip Pro on/off. Null otherwise. */
  setMockPro: ((isPro: boolean) => void) | null;
};
