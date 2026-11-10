// Which screen (or sheet) a component is rendered in. Pressables read it to log
// button_tap {button_id, screen_name}. Every route wraps its content in a provider: `Screen`,
// `FormScreen`, `SheetScreen` and `Sheet` take a `screenName` prop and provide it.
import { createContext, useCallback, useContext, type ReactNode } from 'react';

import { track, type ScreenName } from '@/lib/analytics';

const ScreenNameContext = createContext<ScreenName | null>(null);

export function ScreenNameProvider({ name, children }: { name: ScreenName; children: ReactNode }) {
  return <ScreenNameContext.Provider value={name}>{children}</ScreenNameContext.Provider>;
}

/** Screen of the current route, kept by useScreenTracking (root layout). */
let routeScreenName: ScreenName | null = null;

export function setRouteScreenName(name: ScreenName | null): void {
  routeScreenName = name;
}

/**
 * For hooks used in a screen's own body (above the provider its `Screen` renders), e.g.
 * useReportError: resolves at call time to the provider's name, else the visible route's
 * screen, else 'envelopes'. Never warns.
 */
export function useScreenNameResolver(): () => ScreenName {
  const name = useContext(ScreenNameContext);
  return useCallback(() => name ?? routeScreenName ?? 'envelopes', [name]);
}

/** The current screen name. Falls back to 'envelopes' (and warns in dev) outside a provider. */
export function useScreenName(): ScreenName {
  const name = useContext(ScreenNameContext);
  if (name === null) {
    if (__DEV__) console.warn('[ui] pressable rendered outside a ScreenNameProvider');
    return 'envelopes';
  }
  return name;
}

/** Logs button_tap for a stable snake_case analytics id in the current screen. */
export function useTrackTap(): (analyticsId: string) => void {
  const screenName = useScreenName();
  return useCallback(
    (analyticsId: string) => track({ name: 'button_tap', params: { button_id: analyticsId, screen_name: screenName } }),
    [screenName],
  );
}

/**
 * Props of an element that is pressable only sometimes (ListRow, Card): `onPress` and
 * `analyticsId` come together, so `onPress` without `analyticsId` does not compile.
 */
export type OptionalPress =
  | { onPress?: undefined; onLongPress?: undefined; analyticsId?: undefined }
  | { onPress: () => void; onLongPress?: () => void; analyticsId: string };
