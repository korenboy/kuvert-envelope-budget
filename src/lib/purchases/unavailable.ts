// Adapter for a release build without EXPO_PUBLIC_REVENUECAT_IOS_KEY: purchases are impossible,
// so the paywall shows its "store unavailable / try again" state instead of a fake mock purchase
// that would unlock Pro for free. Pure module.
import type { PurchasesAdapter } from './adapter.ts';

export function createUnavailableAdapter(): PurchasesAdapter {
  const failure = () => ({
    status: 'failed' as const,
    code: 'configuration' as const,
    cause: new Error('RevenueCat API key missing in a release build'),
  });
  return {
    kind: 'unavailable',
    init: async () => {},
    getProStatus: async () => ({ status: 'ok', isPro: false }),
    getProduct: async () => failure(),
    purchase: async () => failure(),
    restore: async () => failure(),
    subscribe: () => () => {},
  };
}
