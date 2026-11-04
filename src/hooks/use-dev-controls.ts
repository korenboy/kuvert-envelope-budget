// Owned by agent A. Dev-only reset / seed (null in production builds).
import type { DevControls } from '@/lib/data';
import { useData } from '@/lib/data/DataProvider';

export function useDevControls(): DevControls | null {
  const { dev } = useData();
  return __DEV__ ? dev : null;
}
