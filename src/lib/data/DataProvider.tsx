import { createContext, useContext, useState, type ReactNode } from 'react';

import type { DataBackend } from './backend';
import { createMemoryData } from './memory';

const DataContext = createContext<DataBackend | null>(null);

/**
 * Provides the repositories to the app. Screens and components never touch it directly:
 * they use the hooks in src/hooks. P0: memory backend. P2 (lead) switches the app to SQLite;
 * tests and the dev gallery keep the memory backend (pass `backend`).
 */
export function DataProvider({ children, backend }: { children: ReactNode; backend?: DataBackend }) {
  const [value] = useState<DataBackend>(() => backend ?? createMemoryData({ latencyMs: 150 }));
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataBackend {
  const value = useContext(DataContext);
  if (value === null) throw new Error('useData must be used inside <DataProvider>');
  return value;
}
