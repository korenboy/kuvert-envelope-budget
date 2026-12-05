// Which screen (or sheet) a component is rendered in. Every route wraps its content in a
// provider: `Screen`, `FormScreen`, `SheetScreen` and `Sheet` take a `screenName` prop and provide
// it. (screen_viewed itself is sent by useScreenTracking and by the in-screen sheets' own code.)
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
