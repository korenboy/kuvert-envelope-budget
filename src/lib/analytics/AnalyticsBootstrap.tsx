// Owned by agent C. Applies the persisted analytics opt-out before the first event, picks
// the adapter, sets user properties and Crashlytics keys. Wraps the app under DataProvider and
// ProProvider. STUB.
import type { ReactNode } from 'react';

export function AnalyticsBootstrap({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
