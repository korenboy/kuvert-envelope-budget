// The SQLite backend's repositories, written against the pure SqlDriver interface so they run
// under node:sqlite in tests and expo-sqlite in the app (./index.ts). Same behavior as the
// memory backend (shared contract tests). Every call is serialized through one queue; every
// multi-row write runs in one transaction; SQLite failures become DataError('storage_failed').
import type { DbOperation } from '../types.ts';
import { canArchive, canDelete } from '../../budget/checks.ts';
import { envelopeAllTimeAvailable } from '../../budget/month.ts';
import { lastDayOfMonth } from '../../time/dates.ts';
import type { DataBackend } from '../backend.ts';
import { ALL_TOPICS, createChangeEmitter, createSerialQueue } from '../change-feed.ts';
import { buildDemoSeed } from '../demo-seed.ts';
import type { IdGenerator } from '../ids.ts';
import { installMarkerFor } from '../install-marker.ts';
import { normalizePayee } from '../payee.ts';
import { DataError, isDataError, type Clock } from '../repositories.ts';
import type { Assignment, DataTopic, Envelope, Id, SettingKey, Settings, Transaction } from '../types.ts';
import { INSTALL_MARKER_STORAGE_KEYS, SETTING_STORAGE_KEYS } from '../types.ts';
import {
  applyEnvelopePatch,
  assertAssignableEnvelope,
  assertExpenseEnvelope,
  mergeTransactionPatch,
  resolveReorder,
  validateAssignmentInputs,
  validateMove,
  validateNewEnvelope,
  validateSetting,
  validateTransactionFields,
  validateYearMonth,
  type ValidTransaction,
} from '../validation.ts';
import { runInTransaction, sqliteErrorCode, type SqlDriver, type SqlExecutor } from './driver.ts';
import {
  ASSIGNMENT_COLUMNS,
  ENVELOPE_COLUMNS,
  TRANSACTION_COLUMNS,
  assignmentFromRow,
  assignmentParams,
  envelopeFromRow,
  envelopeParams,
  parseSettings,
  payeeRuleFromRow,
  serializeSetting,
  transactionFromRow,
  transactionParams,
  type AssignmentRow,
  type EnvelopeRow,
  type PayeeRuleRow,
  type SettingRow,
  type TransactionRow,
} from './rows.ts';

export type SqlBackendOptions = {
  clock: Clock;
  newId: IdGenerator;
  /** Expose DevControls (reset, seedDemo). */
  dev: boolean;
  /** Called for every SQLite failure (before it is rethrown as DataError('storage_failed')). */
  onError?: (operation: DbOperation, code: string, error: unknown) => void;
};

const ENVELOPE_ORDER = 'ORDER BY sort_order, created_at, id';
const TX_NEWEST_FIRST = 'ORDER BY date DESC, created_at DESC, rowid DESC';

const placeholders = (n: number) => Array.from({ length: n }, () => '?').join(', ');
const INSERT_ENVELOPE = `INSERT INTO envelopes (${ENVELOPE_COLUMNS}) VALUES (${placeholders(8)})`;
const INSERT_TRANSACTION = `INSERT INTO transactions (${TRANSACTION_COLUMNS}) VALUES (${placeholders(11)})`;
const INSERT_ASSIGNMENT = `INSERT INTO assignments (${ASSIGNMENT_COLUMNS}) VALUES (${placeholders(6)})`;
const UPSERT_PAYEE_RULE = `INSERT INTO payee_rules (payee_key, envelope_id, updated_at) VALUES (?, ?, ?)
  ON CONFLICT(payee_key) DO UPDATE SET envelope_id = excluded.envelope_id, updated_at = excluded.updated_at`;
const UPSERT_SETTING = 'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value';

export function createSqlBackend(db: SqlDriver, options: SqlBackendOptions): DataBackend {
  const { clock, newId } = options;
  const { feed, emit } = createChangeEmitter();
  const queue = createSerialQueue();

  const fail = (operation: DbOperation, error: unknown): DataError => {
    if (isDataError(error)) return error;
    try {
      options.onError?.(operation, sqliteErrorCode(error), error);
    } catch {
      // Reporting must never mask the storage error.
    }
    return new DataError('storage_failed', error instanceof Error ? error.message : String(error));
  };

  /** Serialized call; emits `topics(result)` after it succeeded (after COMMIT). */
  function op<T>(operation: DbOperation, fn: () => Promise<T>, topics: (result: T) => readonly DataTopic[] = () => []): Promise<T> {
    return queue(async () => {
      let result: T;
      try {
        result = await fn();
      } catch (error) {
        throw fail(operation, error);
      }
      const changed = topics(result);
      if (changed.length > 0) emit(...changed);
      return result;
    });
  }
  const tx = <T>(task: (t: SqlExecutor) => Promise<T>) => runInTransaction(db, task);

  // ---------- helpers (run inside a queued call) ----------
  const getEnvelope = async (t: SqlExecutor, id: Id): Promise<Envelope | null> => {
    const row = await t.first<EnvelopeRow>(`SELECT ${ENVELOPE_COLUMNS} FROM envelopes WHERE id = ?`, [id]);
    return row === null ? null : envelopeFromRow(row);
  };
  const requireEnvelope = async (t: SqlExecutor, id: Id): Promise<Envelope> => {
    const e = await getEnvelope(t, id);
    if (e === null) throw new DataError('not_found', 'envelope not found');
    return e;
  };
  const nextSortOrder = async (t: SqlExecutor): Promise<number> => {
    const row = await t.first<{ next: number }>('SELECT COALESCE(MAX(sort_order), -1) + 1 AS next FROM envelopes');
    return Number(row?.next ?? 0);
  };
  const updateEnvelope = (t: SqlExecutor, e: Envelope) =>
    t.run(
      'UPDATE envelopes SET name = ?, emoji = ?, sort_order = ?, target_minor = ?, archived_at = ?, updated_at = ? WHERE id = ?',
      [e.name, e.emoji, e.sortOrder, e.targetMinor, e.archivedAt, e.updatedAt, e.id],
    );
  /** The envelope's own rows, for the engine checks (archive, delete). */
  const envelopeHistory = async (t: SqlExecutor, e: Envelope) => {
    // Sequential on purpose: one connection, one statement at a time.
    const transactions = await t.all<TransactionRow>(`SELECT ${TRANSACTION_COLUMNS} FROM transactions WHERE envelope_id = ?`, [e.id]);
    const assignments = await t.all<AssignmentRow>(`SELECT ${ASSIGNMENT_COLUMNS} FROM assignments WHERE envelope_id = ?`, [e.id]);
    return { envelopes: [e], transactions: transactions.map(transactionFromRow), assignments: assignments.map(assignmentFromRow) };
  };
  const getTransaction = async (t: SqlExecutor, id: Id): Promise<Transaction | null> => {
    const row = await t.first<TransactionRow>(`SELECT ${TRANSACTION_COLUMNS} FROM transactions WHERE id = ?`, [id]);
    return row === null ? null : transactionFromRow(row);
  };
  const learnPayee = async (t: SqlExecutor, v: ValidTransaction, now: number): Promise<boolean> => {
    if (v.kind !== 'expense' || v.payee === null || v.envelopeId === null) return false;
    const key = normalizePayee(v.payee);
    if (key === '') return false;
    await t.run(UPSERT_PAYEE_RULE, [key, v.envelopeId, now]);
    return true;
  };
  const readSettings = async (t: SqlExecutor): Promise<Settings> => parseSettings(await t.all<SettingRow>('SELECT key, value FROM settings'));
  const writeSetting = async <K extends SettingKey>(t: SqlExecutor, key: K, value: Settings[K]) => {
    const text = serializeSetting(key, value);
    if (text === null) await t.run('DELETE FROM settings WHERE key = ?', [SETTING_STORAGE_KEYS[key]]);
    else await t.run(UPSERT_SETTING, [SETTING_STORAGE_KEYS[key], text]);
  };
  const deleteAll = async (t: SqlExecutor) => {
    // Children first (foreign keys).
    await t.run('DELETE FROM payee_rules');
    await t.run('DELETE FROM assignments');
    await t.run('DELETE FROM transactions');
    await t.run('DELETE FROM envelopes');
  };
  const txTopics = (r: { learned: boolean }): DataTopic[] => (r.learned ? ['transactions', 'payee_rules'] : ['transactions']);

  return {
    kind: 'sqlite',
    clock,
    changes: feed,

    envelopes: {
      list: (opts) =>
        op('load', async () => {
          const where = opts?.includeArchived ? '' : 'WHERE archived_at IS NULL';
          return (await db.all<EnvelopeRow>(`SELECT ${ENVELOPE_COLUMNS} FROM envelopes ${where} ${ENVELOPE_ORDER}`)).map(envelopeFromRow);
        }),
      get: (id) => op('load', () => getEnvelope(db, id)),
      create: (input) =>
        op(
          'envelope_write',
          () =>
            tx(async (t) => {
              const v = validateNewEnvelope(input);
              const now = clock.now();
              const e: Envelope = { id: newId(), ...v, sortOrder: await nextSortOrder(t), archivedAt: null, createdAt: now, updatedAt: now };
              await t.run(INSERT_ENVELOPE, envelopeParams(e));
              return e;
            }),
          () => ['envelopes'],
        ),
      createMany: (inputs) =>
        op(
          'envelope_write',
          async () => {
            const valid = inputs.map(validateNewEnvelope);
            if (valid.length === 0) return [];
            return tx(async (t) => {
              let order = await nextSortOrder(t);
              const now = clock.now();
              const created: Envelope[] = [];
              for (const v of valid) {
                const e: Envelope = { id: newId(), ...v, sortOrder: order, archivedAt: null, createdAt: now, updatedAt: now };
                order += 1;
                await t.run(INSERT_ENVELOPE, envelopeParams(e));
                created.push(e);
              }
              return created;
            });
          },
          (created) => (created.length > 0 ? ['envelopes'] : []),
        ),
      update: (id, patch) =>
        op(
          'envelope_write',
          () =>
            tx(async (t) => {
              const next = { ...applyEnvelopePatch(await requireEnvelope(t, id), patch), updatedAt: clock.now() };
              await updateEnvelope(t, next);
              return next;
            }),
          () => ['envelopes'],
        ),
      reorder: (orderedIds) =>
        op(
          'envelope_write',
          () =>
            tx(async (t) => {
              const all = (await t.all<EnvelopeRow>(`SELECT ${ENVELOPE_COLUMNS} FROM envelopes ${ENVELOPE_ORDER}`)).map(envelopeFromRow);
              const byId = new Map(all.map((e) => [e.id, e]));
              const order = resolveReorder(
                orderedIds,
                all.filter((e) => e.archivedAt === null),
                byId,
              );
              const now = clock.now();
              for (let index = 0; index < order.length; index += 1) {
                const e = byId.get(order[index]);
                if (e !== undefined && e.sortOrder !== index) {
                  await t.run('UPDATE envelopes SET sort_order = ?, updated_at = ? WHERE id = ?', [index, now, e.id]);
                }
              }
            }),
          () => ['envelopes'],
        ),
      archive: (id) =>
        op(
          'envelope_write',
          () =>
            tx(async (t) => {
              const e = await requireEnvelope(t, id);
              if (e.archivedAt !== null) return false;
              if (!canArchive(await envelopeHistory(t, e), id).ok) throw new DataError('envelope_has_balance');
              const now = clock.now();
              await updateEnvelope(t, { ...e, archivedAt: now, updatedAt: now });
              return true;
            }),
          (changed) => (changed ? ['envelopes'] : []),
        ).then(() => undefined),
      emptyAndArchive: (id, input) =>
        op(
          'envelope_write',
          async () => {
            const month = validateYearMonth(input.month);
            if (input.to === id) throw new DataError('invalid_input', 'cannot move the balance to the same envelope');
            return tx(async (t) => {
              const e = await requireEnvelope(t, id);
              if (e.archivedAt !== null) return { movedMinor: 0, changed: false };
              if (input.to !== 'rta') assertAssignableEnvelope(await getEnvelope(t, input.to));
              const balance = envelopeAllTimeAvailable(await envelopeHistory(t, e), id);
              const now = clock.now();
              if (balance !== 0) {
                const group = input.to === 'rta' ? null : newId();
                if (input.to !== 'rta') {
                  const target: Assignment = { id: newId(), envelopeId: input.to, month, amountMinor: balance, transferGroup: group, createdAt: now };
                  await t.run(INSERT_ASSIGNMENT, assignmentParams(target));
                }
                const source: Assignment = { id: newId(), envelopeId: id, month, amountMinor: -balance, transferGroup: group, createdAt: now };
                await t.run(INSERT_ASSIGNMENT, assignmentParams(source));
              }
              await updateEnvelope(t, { ...e, archivedAt: now, updatedAt: now });
              return { movedMinor: balance, changed: true };
            });
          },
          (r): DataTopic[] => (r.changed ? (r.movedMinor !== 0 ? ['envelopes', 'assignments'] : ['envelopes']) : []),
        ).then((r) => ({ movedMinor: r.movedMinor })),
      unarchive: (id) =>
        op(
          'envelope_write',
          () =>
            tx(async (t) => {
              const e = await requireEnvelope(t, id);
              if (e.archivedAt === null) return false;
              await updateEnvelope(t, { ...e, archivedAt: null, sortOrder: await nextSortOrder(t), updatedAt: clock.now() });
              return true;
            }),
          (changed) => (changed ? ['envelopes'] : []),
        ).then(() => undefined),
      delete: (id) =>
        op(
          'envelope_write',
          () =>
            tx(async (t) => {
              const e = await requireEnvelope(t, id);
              if (!canDelete(await envelopeHistory(t, e), id).ok) throw new DataError('envelope_has_history');
              await t.run('DELETE FROM payee_rules WHERE envelope_id = ?', [id]);
              await t.run('DELETE FROM envelopes WHERE id = ?', [id]);
            }),
          () => ['envelopes', 'payee_rules'],
        ),
    },

    transactions: {
      listByMonth: (month) =>
        op('load', async () => {
          validateYearMonth(month);
          const rows = await db.all<TransactionRow>(
            `SELECT ${TRANSACTION_COLUMNS} FROM transactions WHERE date >= ? AND date <= ? ${TX_NEWEST_FIRST}`,
            [`${month}-01`, lastDayOfMonth(month)],
          );
          return rows.map(transactionFromRow);
        }),
      listAll: () =>
        op('load', async () => (await db.all<TransactionRow>(`SELECT ${TRANSACTION_COLUMNS} FROM transactions ${TX_NEWEST_FIRST}`)).map(transactionFromRow)),
      get: (id) => op('load', () => getTransaction(db, id)),
      create: (input) =>
        op(
          'transaction_write',
          () =>
            tx(async (t) => {
              const v = validateTransactionFields(input);
              if (v.envelopeId !== null) assertExpenseEnvelope(await getEnvelope(t, v.envelopeId));
              const now = clock.now();
              const created: Transaction = { id: newId(), ...v, importBatchId: null, importHash: null, createdAt: now, updatedAt: now };
              await t.run(INSERT_TRANSACTION, transactionParams(created));
              return { tx: created, learned: await learnPayee(t, v, now) };
            }),
          txTopics,
        ).then((r) => r.tx),
      update: (id, patch) =>
        op(
          'transaction_write',
          () =>
            tx(async (t) => {
              const existing = await getTransaction(t, id);
              if (existing === null) throw new DataError('not_found', 'transaction not found');
              const v = validateTransactionFields(mergeTransactionPatch(existing, patch));
              if (v.envelopeId !== null) assertExpenseEnvelope(await getEnvelope(t, v.envelopeId), existing.envelopeId);
              const now = clock.now();
              const next: Transaction = { ...existing, ...v, updatedAt: now };
              await t.run(
                'UPDATE transactions SET kind = ?, amount_minor = ?, envelope_id = ?, payee = ?, note = ?, date = ?, updated_at = ? WHERE id = ?',
                [next.kind, next.amountMinor, next.envelopeId, next.payee, next.note, next.date, next.updatedAt, id],
              );
              return { tx: next, learned: await learnPayee(t, v, now) };
            }),
          txTopics,
        ).then((r) => r.tx),
      delete: (id) =>
        op(
          'transaction_write',
          async () => {
            const { changes } = await db.run('DELETE FROM transactions WHERE id = ?', [id]);
            if (changes === 0) throw new DataError('not_found', 'transaction not found');
          },
          () => ['transactions'],
        ),
      recentPayees: (limit) =>
        op('load', async () => {
          const rows = await db.all<{ payee: string }>(
            'SELECT payee FROM transactions WHERE payee IS NOT NULL ORDER BY updated_at DESC, rowid DESC',
          );
          const seen = new Set<string>();
          const result: string[] = [];
          for (const { payee } of rows) {
            if (result.length >= limit) break;
            const key = normalizePayee(payee);
            if (key === '' || seen.has(key)) continue;
            seen.add(key);
            result.push(payee);
          }
          return result;
        }),
      recentEnvelopeIds: (limit) =>
        op('load', async () => {
          const rows = await db.all<{ envelope_id: string }>(
            `SELECT t.envelope_id FROM transactions t JOIN envelopes e ON e.id = t.envelope_id
             WHERE t.kind = 'expense' AND e.archived_at IS NULL ORDER BY t.updated_at DESC, t.rowid DESC`,
          );
          const result: Id[] = [];
          const seen = new Set<Id>();
          for (const { envelope_id } of rows) {
            if (result.length >= limit) break;
            if (seen.has(envelope_id)) continue;
            seen.add(envelope_id);
            result.push(envelope_id);
          }
          return result;
        }),
    },

    assignments: {
      listAll: () =>
        op('load', async () =>
          (await db.all<AssignmentRow>(`SELECT ${ASSIGNMENT_COLUMNS} FROM assignments ORDER BY month, created_at, rowid`)).map(assignmentFromRow),
        ),
      assign: (inputs) =>
        op(
          'assignment_write',
          async () => {
            const valid = validateAssignmentInputs(inputs);
            if (valid.length === 0) return [];
            return tx(async (t) => {
              const checked = new Set<Id>();
              for (const input of valid) {
                if (checked.has(input.envelopeId)) continue;
                assertAssignableEnvelope(await getEnvelope(t, input.envelopeId));
                checked.add(input.envelopeId);
              }
              const now = clock.now();
              const created: Assignment[] = [];
              for (const input of valid) {
                const a: Assignment = { id: newId(), ...input, transferGroup: null, createdAt: now };
                await t.run(INSERT_ASSIGNMENT, assignmentParams(a));
                created.push(a);
              }
              return created;
            });
          },
          (created) => (created.length > 0 ? ['assignments'] : []),
        ),
      move: (input) =>
        op(
          'assignment_write',
          async () => {
            const v = validateMove(input);
            await tx(async (t) => {
              assertAssignableEnvelope(await getEnvelope(t, v.fromEnvelopeId));
              assertAssignableEnvelope(await getEnvelope(t, v.toEnvelopeId));
              const now = clock.now();
              const group = newId();
              const from: Assignment = { id: newId(), envelopeId: v.fromEnvelopeId, month: v.month, amountMinor: -v.amountMinor, transferGroup: group, createdAt: now };
              const to: Assignment = { id: newId(), envelopeId: v.toEnvelopeId, month: v.month, amountMinor: v.amountMinor, transferGroup: group, createdAt: now };
              await t.run(INSERT_ASSIGNMENT, assignmentParams(from));
              await t.run(INSERT_ASSIGNMENT, assignmentParams(to));
            });
          },
          () => ['assignments'],
        ),
      delete: (id) =>
        op(
          'assignment_write',
          async () => {
            const { changes } = await db.run('DELETE FROM assignments WHERE id = ?', [id]);
            if (changes === 0) throw new DataError('not_found', 'assignment not found');
          },
          () => ['assignments'],
        ),
    },

    payeeRules: {
      lookup: (payee) =>
        op('load', async () => {
          const key = normalizePayee(payee);
          if (key === '') return null;
          const row = await db.first<{ envelope_id: string }>(
            `SELECT r.envelope_id FROM payee_rules r JOIN envelopes e ON e.id = r.envelope_id
             WHERE r.payee_key = ? AND e.archived_at IS NULL`,
            [key],
          );
          return row?.envelope_id ?? null;
        }),
      list: () =>
        op('load', async () =>
          (await db.all<PayeeRuleRow>('SELECT payee_key, envelope_id, updated_at FROM payee_rules ORDER BY updated_at DESC, payee_key')).map(
            payeeRuleFromRow,
          ),
        ),
    },

    settings: {
      get: () => op('load', () => readSettings(db)),
      set: (key, value) =>
        op(
          'settings_write',
          async () => {
            validateSetting(key, value);
            await writeSetting(db, key, value);
          },
          () => ['settings'],
        ),
      completeOnboarding: (input) =>
        op(
          'settings_write',
          async () => {
            validateSetting('currency', input.currency);
            const valid = input.envelopes.map(validateNewEnvelope);
            const income = input.startingIncome === null ? null : validateTransactionFields({ kind: 'income', envelopeId: null, payee: null, ...input.startingIncome });
            const assignments = validateAssignmentInputs(
              input.assignments.map((a) => {
                if (!Number.isInteger(a.envelopeIndex) || a.envelopeIndex < 0 || a.envelopeIndex >= valid.length) {
                  throw new DataError('invalid_input', 'assignment refers to an unknown onboarding envelope');
                }
                return { envelopeId: String(a.envelopeIndex), month: a.month, amountMinor: a.amountMinor };
              }),
            );
            return tx(async (t) => {
              const now = clock.now();
              await writeSetting(t, 'currency', input.currency);
              let order = await nextSortOrder(t);
              const created: Envelope[] = [];
              for (const v of valid) {
                const e: Envelope = { id: newId(), ...v, sortOrder: order, archivedAt: null, createdAt: now, updatedAt: now };
                order += 1;
                await t.run(INSERT_ENVELOPE, envelopeParams(e));
                created.push(e);
              }
              if (income !== null) {
                const row: Transaction = { id: newId(), ...income, importBatchId: null, importHash: null, createdAt: now, updatedAt: now };
                await t.run(INSERT_TRANSACTION, transactionParams(row));
              }
              for (const a of assignments) {
                const row: Assignment = { id: newId(), envelopeId: created[Number(a.envelopeId)].id, month: a.month, amountMinor: a.amountMinor, transferGroup: null, createdAt: now };
                await t.run(INSERT_ASSIGNMENT, assignmentParams(row));
              }
              await writeSetting(t, 'onboardingCompleted', true);
              return created;
            });
          },
          () => ['settings', 'envelopes', 'transactions', 'assignments'],
        ),
      markInstall: (appVersion) =>
        op(
          'settings_write',
          () =>
            tx(async (t) => {
              const marker = installMarkerFor(await readSettings(t), appVersion, clock.today());
              if (marker === null) return false;
              await writeSetting(t, 'founder', marker.founder);
              await writeSetting(t, 'installVersion', marker.installVersion);
              await writeSetting(t, 'installDate', marker.installDate);
              return true;
            }),
          (written) => (written ? ['settings'] : []),
        ),
    },

    budget: {
      load: () =>
        op('load', async () => {
          const envelopes = await db.all<EnvelopeRow>(`SELECT ${ENVELOPE_COLUMNS} FROM envelopes ${ENVELOPE_ORDER}`);
          const transactions = await db.all<TransactionRow>(`SELECT ${TRANSACTION_COLUMNS} FROM transactions`);
          const assignments = await db.all<AssignmentRow>(`SELECT ${ASSIGNMENT_COLUMNS} FROM assignments`);
          return {
            envelopes: envelopes.map(envelopeFromRow),
            transactions: transactions.map(transactionFromRow),
            assignments: assignments.map(assignmentFromRow),
          };
        }),
    },

    dev: options.dev
      ? {
          reset: () =>
            op(
              'reset',
              () =>
                tx(async (t) => {
                  await deleteAll(t);
                  // The founder marker survives a dev reset (it is written once per install).
                  await t.run(
                    `DELETE FROM settings WHERE key NOT IN (${INSTALL_MARKER_STORAGE_KEYS.map(() => '?').join(', ')})`,
                    [...INSTALL_MARKER_STORAGE_KEYS],
                  );
                }),
              () => ALL_TOPICS,
            ),
          seedDemo: () =>
            op(
              'seed',
              () =>
                tx(async (t) => {
                  const settings = await readSettings(t);
                  const seed = buildDemoSeed(clock, newId);
                  await deleteAll(t);
                  for (const e of seed.envelopes) await t.run(INSERT_ENVELOPE, envelopeParams(e));
                  for (const x of seed.transactions) await t.run(INSERT_TRANSACTION, transactionParams(x));
                  for (const a of seed.assignments) await t.run(INSERT_ASSIGNMENT, assignmentParams(a));
                  for (const r of seed.payeeRules) await t.run(UPSERT_PAYEE_RULE, [r.payeeKey, r.envelopeId, r.updatedAt]);
                  await writeSetting(t, 'currency', settings.currency ?? 'USD');
                  await writeSetting(t, 'onboardingCompleted', true);
                }),
              () => ALL_TOPICS,
            ),
        }
      : null,
  };
}
