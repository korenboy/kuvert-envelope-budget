// Repository interfaces. CONTRACT (owned by the lead). Screens never import an
// implementation: they use the hooks in src/hooks, which read these through DataProvider.
// Every method rejects with a DataError on failure. Multi-row writes run in one SQL transaction.
import type {
  Assignment,
  AssignmentInput,
  BudgetData,
  CompleteOnboardingInput,
  DataTopic,
  Envelope,
  EmptyAndArchiveInput,
  EnvelopePatch,
  EpochMs,
  Id,
  LocalDate,
  MinorUnits,
  MoveMoneyInput,
  NewEnvelopeInput,
  NewTransactionInput,
  PayeeRule,
  SettingKey,
  Settings,
  Transaction,
  TransactionPatch,
  Unsubscribe,
  YearMonth,
} from './types.ts';

export type DataErrorCode =
  /** The row does not exist. */
  | 'not_found'
  /** Input failed validation (name length, missing envelope on an expense, ...). */
  | 'invalid_input'
  /** Amount outside 1..999,999,999 minor units. */
  | 'amount_out_of_range'
  /** Archive refused: the envelope's available balance is not zero (SPEC §3.9). */
  | 'envelope_has_balance'
  /** Delete refused: the envelope has transactions or assignments (SPEC §3.10). */
  | 'envelope_has_history'
  /** Move money with the same source and target. */
  | 'same_envelope'
  /** SQLite failure (open, migrate, read, write). */
  | 'storage_failed'
  | 'unknown';

export class DataError extends Error {
  readonly code: DataErrorCode;
  constructor(code: DataErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'DataError';
    this.code = code;
  }
}

export function isDataError(value: unknown): value is DataError {
  return value instanceof DataError;
}

/** Injected clock: the only source of "now" and "today" (device time zone). */
export interface Clock {
  now(): EpochMs;
  today(): LocalDate;
  currentMonth(): YearMonth;
}

/** Change notifications so hooks can re-read after any write. */
export interface ChangeFeed {
  subscribe(listener: (topic: DataTopic) => void): Unsubscribe;
}

export interface EnvelopeRepository {
  /** Sorted by sortOrder. Active only unless includeArchived. */
  list(options?: { includeArchived?: boolean }): Promise<Envelope[]>;
  get(id: Id): Promise<Envelope | null>;
  /** Appends at the end of the sort order. */
  create(input: NewEnvelopeInput): Promise<Envelope>;
  /** One SQL transaction (onboarding). Appends in the given order. */
  createMany(inputs: readonly NewEnvelopeInput[]): Promise<Envelope[]>;
  update(id: Id, patch: EnvelopePatch): Promise<Envelope>;
  /** orderedIds = the active envelopes in their new order. */
  reorder(orderedIds: readonly Id[]): Promise<void>;
  /** Rejects 'envelope_has_balance' when the all-time available balance is not 0. */
  archive(id: Id): Promise<void>;
  /**
   * Empties the envelope's all-time balance into Ready to Assign or another active envelope
   * (assignment rows in `month`, a transfer group when to another envelope) and archives it,
   * all in one SQL transaction (SPEC §3.9 "Move the balance to…"). Returns the balance that was
   * moved (signed; negative = an overspent envelope was covered). Already archived → no-op, 0.
   */
  emptyAndArchive(id: Id, input: EmptyAndArchiveInput): Promise<{ movedMinor: MinorUnits }>;
  /** Puts it back at the end of the active list. */
  unarchive(id: Id): Promise<void>;
  /** Rejects 'envelope_has_history' when it has any transaction or assignment. */
  delete(id: Id): Promise<void>;
}

export interface TransactionRepository {
  /** Transactions dated in the month, newest first (date desc, then createdAt desc). */
  listByMonth(month: YearMonth): Promise<Transaction[]>;
  /** All transactions, newest first. */
  listAll(): Promise<Transaction[]>;
  get(id: Id): Promise<Transaction | null>;
  /** Validates; for an expense with a payee also upserts the payee rule (same SQL transaction). */
  create(input: NewTransactionInput): Promise<Transaction>;
  /** Same validation and payee-rule learning as create. */
  update(id: Id, patch: TransactionPatch): Promise<Transaction>;
  delete(id: Id): Promise<void>;
  /** Distinct payees (original casing of the latest use), most recent first. */
  recentPayees(limit: number): Promise<string[]>;
  /** Envelope ids of the most recent expenses, distinct, most recent first. */
  recentEnvelopeIds(limit: number): Promise<Id[]>;
}

export interface AssignmentRepository {
  listAll(): Promise<Assignment[]>;
  /** Batch of assignments in one SQL transaction. Zero amounts are skipped. */
  assign(inputs: readonly AssignmentInput[]): Promise<Assignment[]>;
  /** Two rows (−x source, +x target) sharing a transfer_group, one SQL transaction. */
  move(input: MoveMoneyInput): Promise<void>;
  delete(id: Id): Promise<void>;
}

export interface PayeeRuleRepository {
  /** Envelope id for a payee (normalized lookup), or null. Ignores archived envelopes. */
  lookup(payee: string): Promise<Id | null>;
  list(): Promise<PayeeRule[]>;
}

export interface SettingsRepository {
  get(): Promise<Settings>;
  set<K extends SettingKey>(key: K, value: Settings[K]): Promise<void>;
  /**
   * Onboarding finish in one SQL transaction: currency, envelopes, starting income, assignments,
   * then onboarding_completed = true. A crash midway leaves nothing behind (no duplicate
   * envelopes on the next launch). Returns the created envelopes in input order.
   */
  completeOnboarding(input: CompleteOnboardingInput): Promise<Envelope[]>;
  /**
   * Founder marker, called on every launch with the running app version: on the first launch
   * stores founder + installVersion (installMarkerFor) in one SQL transaction; afterwards does
   * nothing (never overwrites). Resolves true when it wrote the marker.
   */
  markInstall(appVersion: string): Promise<boolean>;
}

export interface BudgetRepository {
  /** Everything the engine needs (all envelopes incl. archived, all transactions, all assignments). */
  load(): Promise<BudgetData>;
}

/** Dev-only controls (Settings → Developer, dev gallery). Null in production builds. */
export interface DevControls {
  /** Deletes every row and resets settings to defaults (onboarding shows again), except the founder marker. */
  reset(): Promise<void>;
  /** Replaces all data with a realistic demo budget (3 months of history, one overspent envelope). */
  seedDemo(): Promise<void>;
}
