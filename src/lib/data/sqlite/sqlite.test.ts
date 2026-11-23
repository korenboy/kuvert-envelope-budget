/// <reference types="node" />
// The SQLite backend logic (sql-backend.ts) against a real SQLite: node:sqlite in memory.
// ./index.ts (expo-sqlite) is never imported here.
import assert from 'node:assert/strict';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { describe, test } from 'node:test';

import { manualClock } from '../../time/clock.ts';
import { runBackendContract } from '../backend-contract.ts';
import { counterIdGenerator } from '../ids.ts';
import { DataError } from '../repositories.ts';
import { DEFAULT_SETTINGS, SETTING_STORAGE_KEYS, type Settings } from '../types.ts';
import { runInTransaction, sqliteErrorCode, type SqlDriver, type SqlExecutor, type SqlValue } from './driver.ts';
import { parseSettings, serializeSetting } from './rows.ts';
import { CONNECTION_PRAGMAS, LATEST_VERSION, MIGRATIONS, SCHEMA_V1, readUserVersion, runMigrations } from './schema.ts';
import { createSqlBackend } from './sql-backend.ts';

function nodeDriver(db: DatabaseSync): SqlDriver {
  const args = (params?: readonly SqlValue[]): SQLInputValue[] => (params ? [...params] : []);
  const executor: SqlExecutor = {
    async run(sql, params) {
      const r = db.prepare(sql).run(...args(params));
      return { changes: Number(r.changes) };
    },
    async all<T>(sql: string, params?: readonly SqlValue[]) {
      return db.prepare(sql).all(...args(params)) as T[];
    },
    async first<T>(sql: string, params?: readonly SqlValue[]) {
      return (db.prepare(sql).get(...args(params)) as T | undefined) ?? null;
    },
    async exec(sql) {
      db.exec(sql);
    },
  };
  return { ...executor, transaction: (task) => runInTransaction(executor, task) };
}

async function openTestDb(): Promise<{ db: DatabaseSync; driver: SqlDriver }> {
  const db = new DatabaseSync(':memory:');
  const driver = nodeDriver(db);
  for (const pragma of CONNECTION_PRAGMAS) await driver.exec(pragma);
  await runMigrations(driver);
  return { db, driver };
}

runBackendContract('sqlite', async ({ clock, newId }) => {
  const { driver } = await openTestDb();
  return createSqlBackend(driver, { clock, newId, dev: true });
});

describe('sqlite: schema v1 matches SPEC §6', () => {
  const sql = SCHEMA_V1.join(';\n');
  const expected: Record<string, string[]> = {
    envelopes: ['id', 'name', 'emoji', 'sort_order', 'target_minor', 'archived_at', 'created_at', 'updated_at'],
    transactions: [
      'id',
      'kind',
      'amount_minor',
      'envelope_id',
      'payee',
      'note',
      'date',
      'import_batch_id',
      'import_hash',
      'created_at',
      'updated_at',
    ],
    assignments: ['id', 'envelope_id', 'month', 'amount_minor', 'transfer_group', 'created_at'],
    payee_rules: ['payee_key', 'envelope_id', 'updated_at'],
    settings: ['key', 'value'],
  };

  test('the migration SQL names every table, column and index', () => {
    for (const [table, columns] of Object.entries(expected)) {
      assert.match(sql, new RegExp(`CREATE TABLE ${table} \\(`));
      for (const column of columns) assert.match(sql, new RegExp(`\\b${column}\\b`), `${table}.${column}`);
    }
    assert.match(sql, /CREATE INDEX tx_date ON transactions\(date\)/);
    assert.match(sql, /CREATE INDEX tx_envelope_date ON transactions\(envelope_id, date\)/);
    assert.match(sql, /CREATE UNIQUE INDEX tx_import_hash ON transactions\(import_hash\) WHERE import_hash IS NOT NULL/);
    assert.match(sql, /CREATE INDEX asg_envelope_month ON assignments\(envelope_id, month\)/);
    assert.match(sql, /CHECK \(kind IN \('expense','income'\)\)/);
    assert.match(sql, /CHECK \(amount_minor > 0\)/);
    assert.match(sql, /CHECK \(amount_minor <> 0\)/);
    assert.match(sql, /envelope_id TEXT REFERENCES envelopes\(id\)/);
    assert.match(sql, /envelope_id TEXT NOT NULL REFERENCES envelopes\(id\)/);
    assert.deepEqual(CONNECTION_PRAGMAS, ['PRAGMA journal_mode = WAL', 'PRAGMA foreign_keys = ON']);
  });

  test('migrating a fresh database creates exactly that schema and sets user_version', async () => {
    const { db, driver } = await openTestDb();
    assert.equal(await readUserVersion(driver), LATEST_VERSION);
    assert.equal(LATEST_VERSION, MIGRATIONS.length);
    for (const [table, columns] of Object.entries(expected)) {
      const info = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
      assert.deepEqual(
        info.map((c) => c.name),
        columns,
        table,
      );
    }
    const indexes = (db.prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND name NOT LIKE 'sqlite_%' ORDER BY name").all() as {
      name: string;
    }[]).map((r) => r.name);
    assert.deepEqual(indexes, ['asg_envelope_month', 'tx_date', 'tx_envelope_date', 'tx_import_hash']);
    // Re-running is a no-op.
    assert.equal(await runMigrations(driver), LATEST_VERSION);
  });

  test('a failing migration rolls back completely', async () => {
    const db = new DatabaseSync(':memory:');
    const driver = nodeDriver(db);
    await runMigrations(driver);
    await assert.rejects(
      runMigrations(driver, [
        ...MIGRATIONS,
        {
          version: 2,
          migrate: async (tx) => {
            await tx.run('CREATE TABLE half_done (id TEXT)');
            await tx.run('THIS IS NOT SQL');
          },
        },
      ]),
    );
    assert.equal(await readUserVersion(driver), 1);
    assert.equal(db.prepare("SELECT name FROM sqlite_master WHERE name = 'half_done'").get(), undefined);
  });

  test('constraints: foreign keys, checks and the unique import hash are enforced', async () => {
    const { db } = await openTestDb();
    assert.throws(() => db.prepare("INSERT INTO assignments VALUES ('a', 'missing', '2026-11', 5, NULL, 0)").run());
    db.prepare("INSERT INTO envelopes VALUES ('e', 'E', '✉️', 0, NULL, NULL, 0, 0)").run();
    assert.throws(() => db.prepare("INSERT INTO assignments VALUES ('a', 'e', '2026-11', 0, NULL, 0)").run());
    assert.throws(() =>
      db.prepare("INSERT INTO transactions VALUES ('t', 'expense', 0, 'e', NULL, NULL, '2026-11-01', NULL, NULL, 0, 0)").run(),
    );
    assert.throws(() =>
      db.prepare("INSERT INTO transactions VALUES ('t', 'refund', 5, 'e', NULL, NULL, '2026-11-01', NULL, NULL, 0, 0)").run(),
    );
    db.prepare("INSERT INTO transactions VALUES ('t1', 'income', 5, NULL, NULL, NULL, '2026-11-01', 'b', 'h', 0, 0)").run();
    db.prepare("INSERT INTO transactions VALUES ('t2', 'income', 5, NULL, NULL, NULL, '2026-11-01', NULL, NULL, 0, 0)").run();
    db.prepare("INSERT INTO transactions VALUES ('t3', 'income', 5, NULL, NULL, NULL, '2026-11-01', NULL, NULL, 0, 0)").run();
    assert.throws(() =>
      db.prepare("INSERT INTO transactions VALUES ('t4', 'income', 5, NULL, NULL, NULL, '2026-11-01', 'b', 'h', 0, 0)").run(),
    );
  });
});

describe('sqlite: storage errors', () => {
  test('SQLite failures reject with storage_failed and call onError', async () => {
    const { db, driver } = await openTestDb();
    const reported: [string, string][] = [];
    const backend = createSqlBackend(driver, {
      clock: manualClock('2026-11-04'),
      newId: counterIdGenerator(),
      dev: false,
      onError: (operation, code) => reported.push([operation, code]),
    });
    assert.equal(backend.dev, null);
    assert.equal(backend.kind, 'sqlite');
    db.exec('DROP TABLE payee_rules');
    await assert.rejects(backend.payeeRules.list(), (e: unknown) => e instanceof DataError && e.code === 'storage_failed');
    // Validation errors are not storage errors and are not reported.
    await assert.rejects(backend.envelopes.create({ name: '', emoji: 'x' }), (e: unknown) => e instanceof DataError && e.code === 'invalid_input');
    const e = await backend.envelopes.create({ name: 'A', emoji: '🅰️' });
    await assert.rejects(
      backend.transactions.create({ kind: 'expense', amountMinor: 1, envelopeId: e.id, date: '2026-11-04', payee: 'Shop' }),
      (err: unknown) => err instanceof DataError && err.code === 'storage_failed',
    );
    // The failed expense was rolled back with its payee rule (same transaction).
    assert.deepEqual(await backend.transactions.listAll(), []);
    assert.equal(reported.length, 2);
    assert.equal(reported[0][0], 'load');
    assert.equal(reported[1][0], 'transaction_write');
    // The queue keeps working after failures.
    assert.equal((await backend.envelopes.list()).length, 1);
  });

  test('sqliteErrorCode extracts data-free codes', () => {
    assert.equal(sqliteErrorCode({ code: 'ERR_SQLITE_ERROR' }), 'ERR_SQLITE_ERROR');
    assert.equal(sqliteErrorCode(new Error('Call to function failed: SQLITE_BUSY (5)')), 'SQLITE_BUSY');
    assert.equal(sqliteErrorCode(new Error('database is locked')), 'SQLITE_BUSY');
    assert.equal(sqliteErrorCode(new Error('UNIQUE constraint failed: x')), 'SQLITE_CONSTRAINT');
    assert.equal(sqliteErrorCode('weird'), 'sqlite_error');
  });

  test('concurrent writes are serialized (no interleaved transactions)', async () => {
    const { driver } = await openTestDb();
    const backend = createSqlBackend(driver, { clock: manualClock('2026-11-04'), newId: counterIdGenerator(), dev: false });
    const created = await Promise.all(Array.from({ length: 20 }, (_, i) => backend.envelopes.create({ name: `E${i}`, emoji: '✉️' })));
    assert.deepEqual(
      created.map((e) => e.sortOrder),
      Array.from({ length: 20 }, (_, i) => i),
    );
  });
});

describe('sqlite: settings rows', () => {
  test('serialize/parse round trip and defaults for junk', () => {
    const settings: Settings = {
      currency: 'JPY',
      onboardingCompleted: true,
      analyticsConsent: 'declined',
      faceIdEnabled: true,
      lastReviewPromptAt: 1_700_000_000_123,
      founder: true,
      installVersion: '1.0.0',
      installDate: '2026-11-04',
    };
    const rows = (Object.keys(settings) as (keyof Settings)[]).flatMap((k) => {
      const value = serializeSetting(k, settings[k]);
      return value === null ? [] : [{ key: SETTING_STORAGE_KEYS[k], value }];
    });
    assert.deepEqual(parseSettings(rows), settings);
    assert.deepEqual(parseSettings([]), DEFAULT_SETTINGS);
    assert.deepEqual(
      parseSettings([
        { key: 'currency', value: 'dollars' },
        { key: 'analytics_enabled', value: 'yes' },
        { key: 'analytics_consent', value: 'maybe' },
        { key: 'install_date', value: '2026-13-01' },
        { key: 'unknown', value: '1' },
        { key: 'last_review_prompt_at', value: 'x' },
        { key: 'founder', value: 'yes' },
        { key: 'install_version', value: 'garbage' },
        { key: 'paywall_seen_onboarding', value: '1' },
      ]),
      DEFAULT_SETTINGS,
    );
    assert.equal(serializeSetting('currency', null), null);
  });

  test('updating from 1.0.0: analytics_enabled=0 reads as declined, anything else as unset', () => {
    assert.equal(parseSettings([{ key: 'analytics_enabled', value: '0' }]).analyticsConsent, 'declined');
    assert.equal(parseSettings([{ key: 'analytics_enabled', value: '1' }]).analyticsConsent, 'unset');
    assert.equal(parseSettings([]).analyticsConsent, 'unset');
    // A stored 1.0.1 choice wins over the old row.
    assert.equal(
      parseSettings([
        { key: 'analytics_enabled', value: '0' },
        { key: 'analytics_consent', value: 'accepted' },
      ]).analyticsConsent,
      'accepted',
    );
  });
});
