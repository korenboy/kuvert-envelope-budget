// Minimal async SQL driver the SQLite backend is written against. Pure module: the Expo
// adapter lives in ./index.ts (expo-sqlite), the test adapter uses node:sqlite.

export type SqlValue = string | number | null;

export type SqlRunResult = { changes: number };

export interface SqlExecutor {
  /** One statement with bound parameters. */
  run(sql: string, params?: readonly SqlValue[]): Promise<SqlRunResult>;
  all<T>(sql: string, params?: readonly SqlValue[]): Promise<T[]>;
  first<T>(sql: string, params?: readonly SqlValue[]): Promise<T | null>;
  /** Several statements, no parameters (schema, pragmas). */
  exec(sql: string): Promise<void>;
}

export interface SqlDriver extends SqlExecutor {
  /** BEGIN IMMEDIATE … COMMIT; ROLLBACK and rethrow on any error. */
  transaction<T>(task: (tx: SqlExecutor) => Promise<T>): Promise<T>;
}

/**
 * Transaction on the same connection. Safe because the backend serializes every call through
 * one queue, so no other statement can interleave (the expo-sqlite withTransactionAsync caveat).
 * We avoid withExclusiveTransactionAsync on purpose: it opens a second connection, where the
 * connection-level `PRAGMA foreign_keys = ON` would not apply (SDK 58 docs).
 */
export async function runInTransaction<T>(executor: SqlExecutor, task: (tx: SqlExecutor) => Promise<T>): Promise<T> {
  await executor.exec('BEGIN IMMEDIATE');
  let result: T;
  try {
    result = await task(executor);
  } catch (error) {
    try {
      await executor.exec('ROLLBACK');
    } catch {
      // SQLite may already have rolled back; keep the original error.
    }
    throw error;
  }
  await executor.exec('COMMIT');
  return result;
}

/** A short, data-free code for analytics (SQLITE_BUSY, SQLITE_CONSTRAINT, …). */
export function sqliteErrorCode(error: unknown): string {
  if (typeof error === 'object' && error !== null) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === 'string' && /^[A-Za-z0-9_]{1,40}$/.test(code)) return code;
    const message = (error as { message?: unknown }).message;
    if (typeof message === 'string') {
      const match = /SQLITE_[A-Z_]+/.exec(message);
      if (match) return match[0];
      if (/database is locked/i.test(message)) return 'SQLITE_BUSY';
      if (/constraint/i.test(message)) return 'SQLITE_CONSTRAINT';
      if (/no such (table|column)/i.test(message)) return 'SQLITE_SCHEMA';
    }
  }
  return 'sqlite_error';
}
