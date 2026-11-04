// Owned by agent C. Pro state + purchase/restore (see src/lib/purchases/types.ts).
import { useProContext } from '@/lib/purchases/ProProvider';
import type { ProState } from '@/lib/purchases/types';

export function usePro(): ProState {
  return useProContext();
}
