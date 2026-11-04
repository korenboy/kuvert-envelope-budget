// SQLite backend for the app (expo-sqlite async API). NOT a pure module: never import it from
// node tests (they exercise ./sql-backend.ts through node:sqlite instead).
//
// The database file is opened in expo-sqlite's default directory, which on iOS is
// <Documents>/SQLite: included in the regular iPhone/iCloud backup (never Caches).
import { getRandomBytes } from 'expo-crypto';
import { openDatabaseAsync, type SQLiteBindValue, type SQLiteDatabase } from 'expo-sqlite';

import type { DbOperation } from '../../analytics/events.ts';
import { systemClock } from '../../time/clock.ts';
import type { DataBackend } from '../backend.ts';
import { createIdGenerator } from '../ids.ts';
import { DataError, type Clock } from '../repositories.ts';
import { runInTransaction, sqliteErrorCode, type SqlDriver, type SqlExecutor, type SqlValue } from './driver.ts';
import { CONNECTION_PRAGMAS, DATABASE_NAME, runMigrations } from './schema.ts';
import { createSqlBackend } from './sql-backend.ts';

export type SqliteDataOptions = {
  /** Every SQLite failure (open, migrate, read, write): log db_error + recordError here. */
  onError?: (operation: DbOperation, code: string, error: unknown) => void;
  /** Expose DevControls (pass __DEV__). Default false. */
  dev?: boolean;
  clock?: Clock;
};

function bind(params: readonly SqlValue[] | undefined): SQLiteBindValue[] {
  return params === undefined ? [] : [...params];
}

function expoDriver(db: SQLiteDatabase): SqlDriver {
  const executor: SqlExecutor = {
    async run(sql, params) {
      const result = await db.runAsync(sql, bind(params));
      return { changes: result.changes };
    },
    all: <T>(sql: string, params?: readonly SqlValue[]) => db.getAllAsync<T>(sql, bind(params)),
    first: <T>(sql: string, params?: readonly SqlValue[]) => db.getFirstAsync<T>(sql, bind(params)),
    exec: (sql) => db.execAsync(sql),
  };
  return { ...executor, transaction: (task) => runInTransaction(executor, task) };
}

/**
 * Opens kuvert.db, sets WAL + foreign keys, runs pending migrations and returns the backend.
 * Rejects with DataError('storage_failed') (after calling onError) when the database cannot
 * be opened or migrated.
 */
export async function createSqliteData(options: SqliteDataOptions = {}): Promise<DataBackend> {
  const report = (operation: DbOperation, error: unknown): DataError => {
    try {
      options.onError?.(operation, sqliteErrorCode(error), error);
    } catch {
      // Reporting must never mask the storage error.
    }
    return new DataError('storage_failed', error instanceof Error ? error.message : String(error));
  };

  let driver: SqlDriver;
  try {
    const db = await openDatabaseAsync(DATABASE_NAME);
    driver = expoDriver(db);
    for (const pragma of CONNECTION_PRAGMAS) await driver.exec(pragma);
  } catch (error) {
    throw report('open', error);
  }

  try {
    await runMigrations(driver);
  } catch (error) {
    throw report('migrate', error);
  }

  return createSqlBackend(driver, {
    clock: options.clock ?? systemClock(),
    newId: createIdGenerator(getRandomBytes),
    dev: options.dev ?? false,
    onError: options.onError,
  });
}
