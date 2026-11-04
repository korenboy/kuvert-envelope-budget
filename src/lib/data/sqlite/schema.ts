// SQLite schema and migrations (SPEC §6). Pure module. Versioned by PRAGMA user_version:
// one function per version, each run in its own transaction together with the version bump.
import { runInTransaction, type SqlDriver, type SqlExecutor } from './driver.ts';

export const DATABASE_NAME = 'kuvert.db';

/** Connection settings, run once after opening (outside any transaction). */
export const CONNECTION_PRAGMAS = ['PRAGMA journal_mode = WAL', 'PRAGMA foreign_keys = ON'] as const;

/** v1 = exactly the schema in SPEC §6. */
export const SCHEMA_V1: readonly string[] = [
  `CREATE TABLE envelopes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  emoji TEXT NOT NULL,
  sort_order INTEGER NOT NULL,
  target_minor INTEGER,
  archived_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
)`,
  `CREATE TABLE transactions (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('expense','income')),
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  envelope_id TEXT REFERENCES envelopes(id),
  payee TEXT,
  note TEXT,
  date TEXT NOT NULL,
  import_batch_id TEXT,
  import_hash TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
)`,
  'CREATE INDEX tx_date ON transactions(date)',
  'CREATE INDEX tx_envelope_date ON transactions(envelope_id, date)',
  'CREATE UNIQUE INDEX tx_import_hash ON transactions(import_hash) WHERE import_hash IS NOT NULL',
  `CREATE TABLE assignments (
  id TEXT PRIMARY KEY,
  envelope_id TEXT NOT NULL REFERENCES envelopes(id),
  month TEXT NOT NULL,
  amount_minor INTEGER NOT NULL CHECK (amount_minor <> 0),
  transfer_group TEXT,
  created_at INTEGER NOT NULL
)`,
  'CREATE INDEX asg_envelope_month ON assignments(envelope_id, month)',
  `CREATE TABLE payee_rules (
  payee_key TEXT PRIMARY KEY,
  envelope_id TEXT NOT NULL REFERENCES envelopes(id),
  updated_at INTEGER NOT NULL
)`,
  'CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)',
];

async function migrateV1(tx: SqlExecutor): Promise<void> {
  for (const statement of SCHEMA_V1) await tx.run(statement);
}

export type Migration = { version: number; migrate: (tx: SqlExecutor) => Promise<void> };

/** Append new versions here (v2 = …); never edit a shipped one. */
export const MIGRATIONS: readonly Migration[] = [{ version: 1, migrate: migrateV1 }];

export const LATEST_VERSION = MIGRATIONS[MIGRATIONS.length - 1].version;

export async function readUserVersion(db: SqlExecutor): Promise<number> {
  const row = await db.first<{ user_version: number }>('PRAGMA user_version');
  return Number(row?.user_version ?? 0);
}

/** Runs every pending migration, each in its own transaction with its user_version bump. */
export async function runMigrations(db: SqlDriver, migrations: readonly Migration[] = MIGRATIONS): Promise<number> {
  let version = await readUserVersion(db);
  for (const m of migrations) {
    if (m.version <= version) continue;
    await runInTransaction(db, async (tx) => {
      await m.migrate(tx);
      // PRAGMA cannot take bound parameters; the version is a trusted integer.
      await tx.exec(`PRAGMA user_version = ${Math.trunc(m.version)}`);
    });
    version = m.version;
  }
  return version;
}
