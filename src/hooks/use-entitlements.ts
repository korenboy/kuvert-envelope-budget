// Owned by agent C. The only way UI code asks "is this feature unlocked?".
import { hasFeature, type Feature } from '@/lib/entitlements';

import { usePro } from './use-pro';

export function useEntitlements(): { isPro: boolean; hasFeature: (feature: Feature) => boolean } {
  const { isPro } = usePro();
  return { isPro, hasFeature: (feature) => hasFeature({ isPro }, feature) };
}
