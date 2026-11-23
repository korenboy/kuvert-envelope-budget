// Domain types for Kuvert's local data. CONTRACT (owned by the lead): change only through
// the lead. Pure TypeScript: no React Native, Expo or SQLite imports.

/** Random id (16 random bytes, base32, lowercase). */
export type Id = string;
/** Local wall date in the device time zone: 'YYYY-MM-DD'. */
export type LocalDate = string;
/** Local calendar month: 'YYYY-MM'. */
export type YearMonth = string;
/** Integer minor units (cents). Never a float. */
export type MinorUnits = number;
/** ISO 4217 code, e.g. 'USD'. */
export type CurrencyCode = string;
/** Epoch milliseconds. */
export type EpochMs = number;
export type Unsubscribe = () => void;

export type Envelope = {
  id: Id;
  /** 1..40 chars, trimmed. */
  name: string;
  emoji: string;
  sortOrder: number;
  /** Monthly target; null = no target. */
  targetMinor: MinorUnits | null;
  /** null = active. */
  archivedAt: EpochMs | null;
  createdAt: EpochMs;
  updatedAt: EpochMs;
};

export type TransactionKind = 'expense' | 'income';

export type Transaction = {
  id: Id;
  kind: TransactionKind;
  /** Always positive: 1..999,999,999. */
  amountMinor: MinorUnits;
  /** Required for expense, null for income. */
  envelopeId: Id | null;
  /** 0..60 chars; null when empty. */
  payee: string | null;
  /** 0..200 chars; null when empty. */
  note: string | null;
  date: LocalDate;
  /** v1.1 CSV import; always null in v1.0. */
  importBatchId: string | null;
  /** v1.1 duplicate detection; always null in v1.0. */
  importHash: string | null;
  createdAt: EpochMs;
  updatedAt: EpochMs;
};

export type Assignment = {
  id: Id;
  envelopeId: Id;
  month: YearMonth;
  /** Signed, never 0. Positive = assign from RTA, negative = un-assign back to RTA. */
  amountMinor: MinorUnits;
  /** Same value on both rows of a move between envelopes; null otherwise. */
  transferGroup: string | null;
  createdAt: EpochMs;
};

export type PayeeRule = {
  /** Normalized payee: lowercase, trimmed, collapsed spaces (see normalizePayee). */
  payeeKey: string;
  envelopeId: Id;
  updatedAt: EpochMs;
};

/** Data operation of a storage failure (Crashlytics error code `db_<operation>`). */
export type DbOperation =
  | 'open'
  | 'migrate'
  | 'load'
  | 'envelope_write'
  | 'transaction_write'
  | 'assignment_write'
  | 'settings_write'
  | 'reset'
  | 'seed';

/**
 * The user's answer to "Help improve Kuvert" (consent sheet / Settings toggle). Only 'accepted'
 * lets analytics (PostHog) and crash reports (Crashlytics) leave the device.
 */
export type AnalyticsConsent = 'unset' | 'accepted' | 'declined';

export const ANALYTICS_CONSENT_VALUES: readonly AnalyticsConsent[] = ['unset', 'accepted', 'declined'];

/** All persisted settings (SQLite `settings` table, one row per key). */
export type Settings = {
  /** null until onboarding picks one. */
  currency: CurrencyCode | null;
  onboardingCompleted: boolean;
  /**
   * Default 'unset' (consent sheet shows). Replaces 1.0.0's `analytics_enabled` (default on): a
   * stored '0' from 1.0.0 (the user turned analytics off) reads as 'declined'.
   */
  analyticsConsent: AnalyticsConsent;
  faceIdEnabled: boolean;
  lastReviewPromptAt: EpochMs | null;
  /**
   * Installed while the app was free (before v1.1), so v1.1 can grandfather the user. Written
   * once with installVersion by settings.markInstall (see install-marker.ts), never cleared.
   */
  founder: boolean;
  /** App version of the first launch ('1.0.0'); null until markInstall ran. */
  installVersion: string | null;
  /**
   * Local date (YYYY-MM-DD) of the first launch, written with installVersion. null until
   * markInstall ran, and for installs marked by 1.0.0 (which did not store a date). Never sent
   * to analytics.
   */
  installDate: LocalDate | null;
};

export type SettingKey = keyof Settings;

/** Storage column names for each setting key (SPEC §6). */
export const SETTING_STORAGE_KEYS: Record<SettingKey, string> = {
  currency: 'currency',
  onboardingCompleted: 'onboarding_completed',
  analyticsConsent: 'analytics_consent',
  faceIdEnabled: 'face_id_enabled',
  lastReviewPromptAt: 'last_review_prompt_at',
  founder: 'founder',
  installVersion: 'install_version',
  installDate: 'install_date',
};

/** 1.0.0's analytics opt-out row ('1' / '0'), read only to carry an explicit "off" over. */
export const LEGACY_ANALYTICS_ENABLED_KEY = 'analytics_enabled';

/** Storage keys of the founder marker: kept by a dev reset, written only by markInstall. */
export const INSTALL_MARKER_STORAGE_KEYS = ['founder', 'install_version', 'install_date'] as const;

export const DEFAULT_SETTINGS: Settings = {
  currency: null,
  onboardingCompleted: false,
  analyticsConsent: 'unset',
  faceIdEnabled: false,
  lastReviewPromptAt: null,
  founder: false,
  installVersion: null,
  installDate: null,
};

// ---------- Inputs ----------

export type NewEnvelopeInput = {
  name: string;
  emoji: string;
  targetMinor?: MinorUnits | null;
};

export type EnvelopePatch = {
  name?: string;
  emoji?: string;
  targetMinor?: MinorUnits | null;
};

export type NewTransactionInput = {
  kind: TransactionKind;
  amountMinor: MinorUnits;
  /** Required for expense; must be null for income. */
  envelopeId: Id | null;
  payee?: string | null;
  note?: string | null;
  date: LocalDate;
};

export type TransactionPatch = Partial<NewTransactionInput>;

export type AssignmentInput = {
  envelopeId: Id;
  month: YearMonth;
  /** Signed, non-zero. Zero entries are skipped by the repository. */
  amountMinor: MinorUnits;
};

export type MoveMoneyInput = {
  fromEnvelopeId: Id;
  toEnvelopeId: Id;
  month: YearMonth;
  /** Positive. */
  amountMinor: MinorUnits;
};

/** Everything the onboarding creates, written in one SQL transaction (SPEC §4.1). */
export type CompleteOnboardingInput = {
  currency: CurrencyCode;
  envelopes: readonly NewEnvelopeInput[];
  /** The "Starting balance" income, or null when skipped. */
  startingIncome: { amountMinor: MinorUnits; note: string | null; date: LocalDate } | null;
  /** Assignments by index into `envelopes`. */
  assignments: readonly { envelopeIndex: number; month: YearMonth; amountMinor: MinorUnits }[];
};

/** Envelope → archive, moving its balance first (SPEC §3.9). */
export type EmptyAndArchiveInput = {
  /** Month the balance-moving assignments are recorded in. */
  month: YearMonth;
  /** Where the balance goes: Ready to Assign or another active envelope. */
  to: 'rta' | Id;
};

/** Everything the engine needs. Loaded in full: a personal budget is small. */
export type BudgetData = {
  envelopes: readonly Envelope[];
  transactions: readonly Transaction[];
  assignments: readonly Assignment[];
};

/** Which part of the data changed (for subscriptions). */
export type DataTopic = 'envelopes' | 'transactions' | 'assignments' | 'payee_rules' | 'settings';

// ---------- Limits (SPEC §3.12, §6) ----------
export const MIN_AMOUNT_MINOR = 1;
export const MAX_AMOUNT_MINOR = 999_999_999;
export const MAX_ENVELOPE_NAME_LENGTH = 40;
export const MAX_PAYEE_LENGTH = 60;
export const MAX_NOTE_LENGTH = 200;
