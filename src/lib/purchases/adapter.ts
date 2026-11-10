// Purchases adapter interface (RevenueCat / mock). The ProProvider owns analytics and state;
// adapters only talk to the store. Pure module.
import type { PurchaseErrorCode } from '../analytics/events.ts';
import type { ProProduct } from './types.ts';

export type AdapterFailure = { status: 'failed'; code: PurchaseErrorCode; cause: unknown };

export type ProductResult = { status: 'ok'; product: ProProduct } | AdapterFailure;

export type AdapterPurchaseResult =
  | { status: 'success'; product: ProProduct }
  | { status: 'cancelled' }
  | { status: 'pending' }
  | AdapterFailure;

export type AdapterRestoreResult = { status: 'restored' } | { status: 'nothing_to_restore' } | AdapterFailure;

export type ProStatusResult = { status: 'ok'; isPro: boolean } | AdapterFailure;

export interface PurchasesAdapter {
  readonly kind: 'revenuecat' | 'mock' | 'unavailable';
  /** Configures the SDK (once per process; safe to call again). */
  init(): Promise<void>;
  getProStatus(): Promise<ProStatusResult>;
  getProduct(): Promise<ProductResult>;
  purchase(): Promise<AdapterPurchaseResult>;
  restore(): Promise<AdapterRestoreResult>;
  /** Entitlement changes pushed by the store (refunds, purchases on another device, Ask to Buy approval). */
  subscribe(listener: (isPro: boolean) => void): () => void;
  /** Mock only. */
  setMockPro?: (isPro: boolean) => void;
}
