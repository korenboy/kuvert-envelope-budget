// Mock purchases adapter: development variant (no StoreKit on a Personal Team build) and builds
// without EXPO_PUBLIC_REVENUECAT_IOS_KEY. Realistic delays, a "$14.99" product, mock Pro kept in
// memory for this run. Behaviour can be switched from the dev tools (setMockPurchaseBehavior).
// Pure module.
import type { PurchaseErrorCode } from '../analytics/events.ts';
import type { PurchasesAdapter } from './adapter.ts';
import { PRODUCT_ID, type ProProduct } from './types.ts';

export type MockPurchaseBehavior = {
  purchase: 'success' | 'cancel' | 'fail' | 'pending';
  restore: 'auto' | 'restored' | 'nothing' | 'fail';
  offerings: 'ok' | 'fail';
  /** Error code used by the 'fail' behaviours. */
  failCode: PurchaseErrorCode;
};

export const MOCK_PRODUCT: ProProduct = {
  productId: PRODUCT_ID,
  priceString: '$14.99',
  price: 14.99,
  currencyCode: 'USD',
};

const DEFAULT_BEHAVIOR: MockPurchaseBehavior = { purchase: 'success', restore: 'auto', offerings: 'ok', failCode: 'network' };

// Module state: survives provider remounts, reset on reload.
let mockIsPro = false;
let behavior: MockPurchaseBehavior = { ...DEFAULT_BEHAVIOR };
/** Pro was bought (or toggled on) in this run: what a restore would find. */
let purchasedThisRun = false;
const listeners = new Set<(isPro: boolean) => void>();

function setPro(isPro: boolean): void {
  mockIsPro = isPro;
  for (const l of listeners) l(isPro);
}

/** Dev tools: simulate cancel / failure / Ask to Buy / offerings failure. */
export function setMockPurchaseBehavior(patch: Partial<MockPurchaseBehavior>): void {
  behavior = { ...behavior, ...patch };
}

export function getMockPurchaseBehavior(): MockPurchaseBehavior {
  return behavior;
}

/** Tests: back to a fresh run. */
export function resetMockPurchases(): void {
  mockIsPro = false;
  purchasedThisRun = false;
  behavior = { ...DEFAULT_BEHAVIOR };
  listeners.clear();
}

export function createMockAdapter(options?: { delayMs?: number }): PurchasesAdapter {
  const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, options?.delayMs ?? ms));
  const failure = () => ({ status: 'failed' as const, code: behavior.failCode, cause: new Error(`mock ${behavior.failCode}`) });
  return {
    kind: 'mock',
    init: async () => {},
    getProStatus: async () => {
      await delay(200);
      return { status: 'ok', isPro: mockIsPro };
    },
    getProduct: async () => {
      await delay(600);
      if (behavior.offerings === 'fail') return failure();
      return { status: 'ok', product: MOCK_PRODUCT };
    },
    purchase: async () => {
      await delay(1200);
      switch (behavior.purchase) {
        case 'cancel':
          return { status: 'cancelled' };
        case 'pending':
          return { status: 'pending' };
        case 'fail':
          return failure();
        case 'success':
          purchasedThisRun = true;
          setPro(true);
          return { status: 'success', product: MOCK_PRODUCT };
      }
    },
    restore: async () => {
      await delay(1000);
      if (behavior.restore === 'fail') return failure();
      const found = behavior.restore === 'restored' || (behavior.restore === 'auto' && (purchasedThisRun || mockIsPro));
      if (!found) return { status: 'nothing_to_restore' };
      setPro(true);
      return { status: 'restored' };
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    setMockPro: (isPro) => {
      if (isPro) purchasedThisRun = true;
      setPro(isPro);
    },
  };
}
