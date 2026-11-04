// Owned by agent B. One screen_view per route change (ANALYTICS §2). Used once, in the root layout.
import { useGlobalSearchParams, usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';

import { breadcrumb, trackScreen } from '@/lib/analytics';

import { screenNameForPath } from './screen-names';

export function useScreenTracking(): void {
  const pathname = usePathname();
  const params = useGlobalSearchParams<{ id?: string; mode?: string }>();
  const id = typeof params.id === 'string' ? params.id : undefined;
  const mode = typeof params.mode === 'string' ? params.mode : undefined;
  const name = screenNameForPath(pathname, { id, mode });
  const last = useRef<string | null>(null);

  useEffect(() => {
    if (name === null || name === last.current) return;
    last.current = name;
    trackScreen(name);
    breadcrumb(`screen:${name}`);
  }, [name]);
}
