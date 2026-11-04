// STUB from P0.5 — agent C implements (RevenueCat adapter when EXPO_PUBLIC_REVENUECAT_IOS_KEY is
// set and the variant is production; mock adapter otherwise). Keep these exports.
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

import type { ProState } from './types';

const ProContext = createContext<ProState | null>(null);

export function ProProvider({ children }: { children: ReactNode }) {
  const [isPro, setIsPro] = useState(false);
  const value = useMemo<ProState>(
    () => ({
      isPro,
      loading: false,
      product: { productId: 'kuvert_pro_lifetime', priceString: '$14.99', price: 14.99, currencyCode: 'USD' },
      productError: null,
      adapter: 'mock',
      purchase: async () => {
        setIsPro(true);
        return { status: 'success' };
      },
      restore: async () => ({ status: 'nothing_to_restore', isPro: false }),
      reloadProduct: async () => {},
      setMockPro: setIsPro,
    }),
    [isPro],
  );
  return <ProContext.Provider value={value}>{children}</ProContext.Provider>;
}

export function useProContext(): ProState {
  const value = useContext(ProContext);
  if (value === null) throw new Error('usePro must be used inside <ProProvider>');
  return value;
}
