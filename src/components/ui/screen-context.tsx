// Which screen (or sheet) a component is rendered in. In-screen sheets (`Sheet`) read it to log
// screen_viewed when they open. Every route wraps its content in a provider: `Screen`,
// `FormScreen`, `SheetScreen` and `Sheet` take a `screenName` prop and provide it.
import { createContext, type ReactNode } from 'react';

import type { ScreenName } from '@/lib/analytics';

const ScreenNameContext = createContext<ScreenName | null>(null);

export function ScreenNameProvider({ name, children }: { name: ScreenName; children: ReactNode }) {
  return <ScreenNameContext.Provider value={name}>{children}</ScreenNameContext.Provider>;
}

/**
 * Props of an element that is pressable only sometimes (ListRow, Card): `onPress` and
 * `analyticsId` come together, so `onPress` without `analyticsId` does not compile.
 */
export type OptionalPress =
  | { onPress?: undefined; onLongPress?: undefined; analyticsId?: undefined }
  | { onPress: () => void; onLongPress?: () => void; analyticsId: string };
