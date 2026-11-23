// In-memory backend: the reference behavior for SQLite (tests, dev gallery). Pure module.
// Every call awaits the optional latency, then validates fully before mutating, so a failed
// call never leaves partial state (the equivalent of one SQL transaction).
import { canArchive, canDelete } from '../../budget/checks.ts';
import { compareEnvelopes, envelopeAllTimeAvailable } from '../../budget/month.ts';
import { systemClock } from '../../time/clock.ts';
import { monthOf } from '../../time/dates.ts';
import type { DataBackend } from '../backend.ts';
import { ALL_TOPICS, createChangeEmitter } from '../change-feed.ts';
import { buildDemoSeed } from '../demo-seed.ts';
import { createIdGenerator, defaultRandomBytes, type IdGenerator } from '../ids.ts';
import { installMarkerFor } from '../install-marker.ts';
import { normalizePayee } from '../payee.ts';
import { DataError, type Clock } from '../repositories.ts';
import type { Assignment, BudgetData, DataTopic, Envelope, Id, PayeeRule, Settings, Transaction } from '../types.ts';
import { DEFAULT_SETTINGS } from '../types.ts';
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

export type MemoryDataOptions = {
  clock?: Clock;
  /** Artificial latency in ms for every call (makes loading states visible). */
  latencyMs?: number;
  /** Start with the demo seed. */
  seed?: 'empty' | 'demo';
  /** Expose DevControls (default true). */
  dev?: boolean;
  /** Id generator (default: crypto.getRandomValues, base32). */
  newId?: IdGenerator;
};

type State = {
  envelopes: Map<Id, Envelope>;
  /** Insertion sequence per transaction: tie-breaker like SQLite's rowid. */
  transactions: Map<Id, { tx: Transaction; seq: number }>;
  assignments: Map<Id, { asg: Assignment; seq: number }>;
  payeeRules: Map<string, PayeeRule>;
  settings: Settings;
  seq: number;
};

function emptyState(): State {
  return {
    envelopes: new Map(),
    transactions: new Map(),
    assignments: new Map(),
    payeeRules: new Map(),
    settings: { ...DEFAULT_SETTINGS },
    seq: 0,
  };
}

/** Newest first: date desc, createdAt desc, insertion desc (same as the SQLite ORDER BY). */
function newestFirst(a: { tx: Transaction; seq: number }, b: { tx: Transaction; seq: number }): number {
  if (a.tx.date !== b.tx.date) return a.tx.date < b.tx.date ? 1 : -1;
  return b.tx.createdAt - a.tx.createdAt || b.seq - a.seq;
}

/** Most recently used first: updatedAt desc, insertion desc. */
function recentlyUsed(a: { tx: Transaction; seq: number }, b: { tx: Transaction; seq: number }): number {
  return b.tx.updatedAt - a.tx.updatedAt || b.seq - a.seq;
}

export function createMemoryData(options: MemoryDataOptions = {}): DataBackend {
  const clock = options.clock ?? systemClock();
  const newId = options.newId ?? createIdGenerator(defaultRandomBytes());
  const latencyMs = options.latencyMs ?? 0;
  const { feed, emit } = createChangeEmitter();
  let state = emptyState();

  const delay = (): Promise<void> => (latencyMs > 0 ? new Promise((resolve) => setTimeout(resolve, latencyMs)) : Promise.resolve());

  const nextSeq = () => {
    state.seq += 1;
    return state.seq;
  };

  const budgetData = (): BudgetData => ({
    envelopes: [...state.envelopes.values()],
    transactions: [...state.transactions.values()].map((r) => r.tx),
    assignments: [...state.assignments.values()].map((r) => r.asg),
  });

  const activeSorted = (): Envelope[] => [...state.envelopes.values()].filter((e) => e.archivedAt === null).sort(compareEnvelopes);

  const nextSortOrder = (): number => {
    let max = -1;
    for (const e of state.envelopes.values()) max = Math.max(max, e.sortOrder);
    return max + 1;
  };

  const requireEnvelope = (id: Id): Envelope => {
    const envelope = state.envelopes.get(id);
    if (envelope === undefined) throw new DataError('not_found', 'envelope not found');
    return envelope;
  };

  /** Upserts payee → envelope for an expense with a payee. Returns whether a rule changed. */
  const learnPayee = (tx: ValidTransaction, now: number): boolean => {
    if (tx.kind !== 'expense' || tx.payee === null || tx.envelopeId === null) return false;
    const payeeKey = normalizePayee(tx.payee);
    if (payeeKey === '') return false;
    state.payeeRules.set(payeeKey, { payeeKey, envelopeId: tx.envelopeId, updatedAt: now });
    return true;
  };

  const applySeed = (kind: 'empty' | 'demo') => {
    const settings = state.settings;
    state = emptyState();
    if (kind === 'empty') return;
    const seed = buildDemoSeed(clock, newId);
    for (const e of seed.envelopes) state.envelopes.set(e.id, e);
    for (const tx of seed.transactions) state.transactions.set(tx.id, { tx, seq: nextSeq() });
    for (const asg of seed.assignments) state.assignments.set(asg.id, { asg, seq: nextSeq() });
    for (const r of seed.payeeRules) state.payeeRules.set(r.payeeKey, r);
    state.settings = { ...settings, currency: settings.currency ?? 'USD', onboardingCompleted: true };
  };

  if (options.seed === 'demo') applySeed('demo');

  /** Runs a call after the latency; emits the topics only when it succeeds. */
  async function call<T>(fn: () => T, topics: (result: T) => readonly DataTopic[] = () => []): Promise<T> {
    await delay();
    const result = fn();
    const changed = topics(result);
    if (changed.length > 0) emit(...changed);
    return result;
  }

  const copyEnvelope = (e: Envelope): Envelope => ({ ...e });
  const copyTx = (t: Transaction): Transaction => ({ ...t });

  return {
    kind: 'memory',
    clock,
    changes: feed,

    envelopes: {
      list: (opts) =>
        call(() => {
          const all = [...state.envelopes.values()].sort(compareEnvelopes);
          return (opts?.includeArchived ? all : all.filter((e) => e.archivedAt === null)).map(copyEnvelope);
        }),
      get: (id) =>
        call(() => {
          const e = state.envelopes.get(id);
          return e === undefined ? null : copyEnvelope(e);
        }),
      create: (input) =>
        call(
          () => {
            const v = validateNewEnvelope(input);
            const now = clock.now();
            const envelope: Envelope = { id: newId(), ...v, sortOrder: nextSortOrder(), archivedAt: null, createdAt: now, updatedAt: now };
            state.envelopes.set(envelope.id, envelope);
            return copyEnvelope(envelope);
          },
          () => ['envelopes'],
        ),
      createMany: (inputs) =>
        call(
          () => {
            const valid = inputs.map(validateNewEnvelope);
            let order = nextSortOrder();
            const now = clock.now();
            const created = valid.map((v) => {
              const envelope: Envelope = { id: newId(), ...v, sortOrder: order, archivedAt: null, createdAt: now, updatedAt: now };
              order += 1;
              return envelope;
            });
            for (const e of created) state.envelopes.set(e.id, e);
            return created.map(copyEnvelope);
          },
          (created) => (created.length > 0 ? ['envelopes'] : []),
        ),
      update: (id, patch) =>
        call(
          () => {
            const next = { ...applyEnvelopePatch(requireEnvelope(id), patch), updatedAt: clock.now() };
            state.envelopes.set(id, next);
            return copyEnvelope(next);
          },
          () => ['envelopes'],
        ),
      reorder: (orderedIds) =>
        call(
          () => {
            const order = resolveReorder(orderedIds, activeSorted(), state.envelopes);
            const now = clock.now();
            order.forEach((id, index) => {
              const e = requireEnvelope(id);
              if (e.sortOrder !== index) state.envelopes.set(id, { ...e, sortOrder: index, updatedAt: now });
            });
          },
          () => ['envelopes'],
        ),
      archive: (id) =>
        call(
          () => {
            const e = requireEnvelope(id);
            if (e.archivedAt !== null) return false;
            const check = canArchive(budgetData(), id);
            if (!check.ok) throw new DataError('envelope_has_balance');
            const now = clock.now();
            state.envelopes.set(id, { ...e, archivedAt: now, updatedAt: now });
            return true;
          },
          (changed) => (changed ? ['envelopes'] : []),
        ).then(() => undefined),
      emptyAndArchive: (id, input) =>
        call(
          () => {
            const month = validateYearMonth(input.month);
            if (input.to === id) throw new DataError('invalid_input', 'cannot move the balance to the same envelope');
            const e = requireEnvelope(id);
            if (e.archivedAt !== null) return { movedMinor: 0, changed: false };
            if (input.to !== 'rta') assertAssignableEnvelope(state.envelopes.get(input.to));
            const balance = envelopeAllTimeAvailable(budgetData(), id);
            const now = clock.now();
            if (balance !== 0) {
              const group = input.to === 'rta' ? null : newId();
              const rows: Assignment[] = [{ id: newId(), envelopeId: id, month, amountMinor: -balance, transferGroup: group, createdAt: now }];
              if (input.to !== 'rta') rows.push({ id: newId(), envelopeId: input.to, month, amountMinor: balance, transferGroup: group, createdAt: now });
              for (const asg of rows) state.assignments.set(asg.id, { asg, seq: nextSeq() });
            }
            state.envelopes.set(id, { ...e, archivedAt: now, updatedAt: now });
            return { movedMinor: balance, changed: true };
          },
          (r): DataTopic[] => (r.changed ? (r.movedMinor !== 0 ? ['envelopes', 'assignments'] : ['envelopes']) : []),
        ).then((r) => ({ movedMinor: r.movedMinor })),
      unarchive: (id) =>
        call(
          () => {
            const e = requireEnvelope(id);
            if (e.archivedAt === null) return false;
            state.envelopes.set(id, { ...e, archivedAt: null, sortOrder: nextSortOrder(), updatedAt: clock.now() });
            return true;
          },
          (changed) => (changed ? ['envelopes'] : []),
        ).then(() => undefined),
      delete: (id) =>
        call(
          () => {
            requireEnvelope(id);
            if (!canDelete(budgetData(), id).ok) throw new DataError('envelope_has_history');
            state.envelopes.delete(id);
            for (const [key, rule] of state.payeeRules) if (rule.envelopeId === id) state.payeeRules.delete(key);
          },
          () => ['envelopes', 'payee_rules'],
        ),
    },

    transactions: {
      listByMonth: (month) =>
        call(() => {
          validateYearMonth(month);
          return [...state.transactions.values()]
            .filter((r) => monthOf(r.tx.date) === month)
            .sort(newestFirst)
            .map((r) => copyTx(r.tx));
        }),
      listAll: () => call(() => [...state.transactions.values()].sort(newestFirst).map((r) => copyTx(r.tx))),
      get: (id) =>
        call(() => {
          const r = state.transactions.get(id);
          return r === undefined ? null : copyTx(r.tx);
        }),
      create: (input) =>
        call(
          () => {
            const v = validateTransactionFields(input);
            if (v.envelopeId !== null) assertExpenseEnvelope(state.envelopes.get(v.envelopeId));
            const now = clock.now();
            const tx: Transaction = { id: newId(), ...v, importBatchId: null, importHash: null, createdAt: now, updatedAt: now };
            state.transactions.set(tx.id, { tx, seq: nextSeq() });
            const learned = learnPayee(v, now);
            return { tx: copyTx(tx), learned };
          },
          (r): DataTopic[] => (r.learned ? ['transactions', 'payee_rules'] : ['transactions']),
        ).then((r) => r.tx),
      update: (id, patch) =>
        call(
          () => {
            const existing = state.transactions.get(id);
            if (existing === undefined) throw new DataError('not_found', 'transaction not found');
            const v = validateTransactionFields(mergeTransactionPatch(existing.tx, patch));
            if (v.envelopeId !== null) assertExpenseEnvelope(state.envelopes.get(v.envelopeId), existing.tx.envelopeId);
            const now = clock.now();
            const tx: Transaction = { ...existing.tx, ...v, updatedAt: now };
            state.transactions.set(id, { tx, seq: existing.seq });
            const learned = learnPayee(v, now);
            return { tx: copyTx(tx), learned };
          },
          (r): DataTopic[] => (r.learned ? ['transactions', 'payee_rules'] : ['transactions']),
        ).then((r) => r.tx),
      delete: (id) =>
        call(
          () => {
            if (!state.transactions.delete(id)) throw new DataError('not_found', 'transaction not found');
          },
          () => ['transactions'],
        ),
      recentPayees: (limit) =>
        call(() => {
          const seen = new Set<string>();
          const result: string[] = [];
          for (const r of [...state.transactions.values()].sort(recentlyUsed)) {
            if (result.length >= limit) break;
            if (r.tx.payee === null) continue;
            const key = normalizePayee(r.tx.payee);
            if (key === '' || seen.has(key)) continue;
            seen.add(key);
            result.push(r.tx.payee);
          }
          return result;
        }),
      recentEnvelopeIds: (limit) =>
        call(() => {
          const seen = new Set<Id>();
          const result: Id[] = [];
          for (const r of [...state.transactions.values()].sort(recentlyUsed)) {
            if (result.length >= limit) break;
            const id = r.tx.envelopeId;
            if (r.tx.kind !== 'expense' || id === null || seen.has(id)) continue;
            seen.add(id);
            const envelope = state.envelopes.get(id);
            if (envelope === undefined || envelope.archivedAt !== null) continue;
            result.push(id);
          }
          return result;
        }),
    },

    assignments: {
      listAll: () =>
        call(() =>
          [...state.assignments.values()]
            .sort((a, b) => (a.asg.month < b.asg.month ? -1 : a.asg.month > b.asg.month ? 1 : a.asg.createdAt - b.asg.createdAt || a.seq - b.seq))
            .map((r) => ({ ...r.asg })),
        ),
      assign: (inputs) =>
        call(
          () => {
            const valid = validateAssignmentInputs(inputs);
            for (const input of valid) assertAssignableEnvelope(state.envelopes.get(input.envelopeId));
            const now = clock.now();
            const created: Assignment[] = valid.map((input) => ({
              id: newId(),
              envelopeId: input.envelopeId,
              month: input.month,
              amountMinor: input.amountMinor,
              transferGroup: null,
              createdAt: now,
            }));
            for (const asg of created) state.assignments.set(asg.id, { asg, seq: nextSeq() });
            return created.map((a) => ({ ...a }));
          },
          (created) => (created.length > 0 ? ['assignments'] : []),
        ),
      move: (input) =>
        call(
          () => {
            const v = validateMove(input);
            assertAssignableEnvelope(state.envelopes.get(v.fromEnvelopeId));
            assertAssignableEnvelope(state.envelopes.get(v.toEnvelopeId));
            const now = clock.now();
            const group = newId();
            const rows: Assignment[] = [
              { id: newId(), envelopeId: v.fromEnvelopeId, month: v.month, amountMinor: -v.amountMinor, transferGroup: group, createdAt: now },
              { id: newId(), envelopeId: v.toEnvelopeId, month: v.month, amountMinor: v.amountMinor, transferGroup: group, createdAt: now },
            ];
            for (const asg of rows) state.assignments.set(asg.id, { asg, seq: nextSeq() });
          },
          () => ['assignments'],
        ),
      delete: (id) =>
        call(
          () => {
            if (!state.assignments.delete(id)) throw new DataError('not_found', 'assignment not found');
          },
          () => ['assignments'],
        ),
    },

    payeeRules: {
      lookup: (payee) =>
        call(() => {
          const key = normalizePayee(payee);
          if (key === '') return null;
          const rule = state.payeeRules.get(key);
          if (rule === undefined) return null;
          const envelope = state.envelopes.get(rule.envelopeId);
          return envelope !== undefined && envelope.archivedAt === null ? rule.envelopeId : null;
        }),
      list: () => call(() => [...state.payeeRules.values()].sort((a, b) => b.updatedAt - a.updatedAt).map((r) => ({ ...r }))),
    },

    settings: {
      get: () => call(() => ({ ...state.settings })),
      set: (key, value) =>
        call(
          () => {
            state.settings = { ...state.settings, [key]: validateSetting(key, value) };
          },
          () => ['settings'],
        ),
      completeOnboarding: (input) =>
        call(
          () => {
            // Validate everything first, then mutate: all or nothing like the SQL transaction.
            const currency = validateSetting('currency', input.currency);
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
            const now = clock.now();
            let order = nextSortOrder();
            const created = valid.map((v) => {
              const envelope: Envelope = { id: newId(), ...v, sortOrder: order, archivedAt: null, createdAt: now, updatedAt: now };
              order += 1;
              return envelope;
            });
            for (const e of created) state.envelopes.set(e.id, e);
            if (income !== null) {
              const tx: Transaction = { id: newId(), ...income, importBatchId: null, importHash: null, createdAt: now, updatedAt: now };
              state.transactions.set(tx.id, { tx, seq: nextSeq() });
            }
            for (const a of assignments) {
              const asg: Assignment = { id: newId(), envelopeId: created[Number(a.envelopeId)].id, month: a.month, amountMinor: a.amountMinor, transferGroup: null, createdAt: now };
              state.assignments.set(asg.id, { asg, seq: nextSeq() });
            }
            state.settings = { ...state.settings, currency, onboardingCompleted: true };
            return created.map(copyEnvelope);
          },
          (): DataTopic[] => ['settings', 'envelopes', 'transactions', 'assignments'],
        ),
      markInstall: (appVersion) =>
        call(
          () => {
            const marker = installMarkerFor(state.settings, appVersion, clock.today());
            if (marker === null) return false;
            state.settings = { ...state.settings, ...marker };
            return true;
          },
          (written): DataTopic[] => (written ? ['settings'] : []),
        ),
    },

    budget: {
      load: () =>
        call(() => {
          const d = budgetData();
          return {
            envelopes: [...d.envelopes].sort(compareEnvelopes).map(copyEnvelope),
            transactions: d.transactions.map(copyTx),
            assignments: d.assignments.map((a) => ({ ...a })),
          };
        }),
    },

    dev:
      options.dev === false
        ? null
        : {
            reset: () =>
              call(
                () => {
                  // The founder marker survives a dev reset (it is written once per install).
                  const { founder, installVersion, installDate } = state.settings;
                  state = emptyState();
                  state.settings = { ...state.settings, founder, installVersion, installDate };
                },
                () => ALL_TOPICS,
              ),
            seedDemo: () =>
              call(
                () => applySeed('demo'),
                () => ALL_TOPICS,
              ),
          },
  };
}
