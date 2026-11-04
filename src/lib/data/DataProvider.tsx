import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { recordError, track } from '@/lib/analytics';

import type { DataBackend } from './backend';
import { createSqliteData } from './sqlite';

const DataContext = createContext<DataBackend | null>(null);

/**
 * Provides the repositories to the app. Production and dev builds use SQLite (kuvert.db in
 * Documents). Tests and the dev gallery pass `backend` (memory). While SQLite opens and
 * migrates, nothing renders (the splash screen is still up). If it cannot open, the error is
 * thrown during render so the root error boundary shows its friendly screen.
 */
export function DataProvider({ children, backend }: { children: ReactNode; backend?: DataBackend }) {
  const [value, setValue] = useState<DataBackend | null>(backend ?? null);
  const [failure, setFailure] = useState<unknown>(null);

  useEffect(() => {
    if (backend) return;
    let cancelled = false;
    createSqliteData({
      dev: __DEV__,
      onError: (operation, code, error) => {
        track({ name: 'db_error', params: { operation, code } });
        recordError(error, `db_${operation}`);
      },
    }).then(
      (created) => {
        if (!cancelled) setValue(created);
      },
      (error: unknown) => {
        if (!cancelled) setFailure(error ?? new Error('storage_failed'));
      },
    );
    return () => {
      cancelled = true;
    };
  }, [backend]);

  if (failure !== null) throw failure;
  if (value === null) return null;
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataBackend {
  const value = useContext(DataContext);
  if (value === null) throw new Error('useData must be used inside <DataProvider>');
  return value;
}
