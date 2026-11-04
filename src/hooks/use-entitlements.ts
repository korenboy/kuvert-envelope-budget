// Owned by agent C. The only way UI code asks "is this feature unlocked?".
import { useMemo } from 'react';

import { canCreateEnvelope, canViewMonth, hasFeature, type Feature } from '@/lib/entitlements';

import { usePro } from './use-pro';

export type EntitlementsApi = {
  isPro: boolean;
  /** True until the first Pro check finished (avoid flashing paywalls on launch). */
  loading: boolean;
  hasFeature: (feature: Feature) => boolean;
  /** One more active envelope allowed, given the current active count? */
  canCreateEnvelope: (activeCount: number) => boolean;
  /** Can a month `monthsBack` months before the current one be opened (0 = current)? */
  canViewMonth: (monthsBack: number) => boolean;
};

export function useEntitlements(): EntitlementsApi {
  const { isPro, loading } = usePro();
  return useMemo(() => {
    const ent = { isPro };
    return {
      isPro,
      loading,
      hasFeature: (feature: Feature) => hasFeature(ent, feature),
      canCreateEnvelope: (activeCount: number) => canCreateEnvelope(ent, activeCount),
      canViewMonth: (monthsBack: number) => canViewMonth(ent, monthsBack),
    };
  }, [isPro, loading]);
}
