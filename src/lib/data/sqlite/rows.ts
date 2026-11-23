// Row ↔ domain mapping for the SQLite backend. Pure module.
import type { SqlValue } from './driver.ts';
import type { Assignment, Envelope, PayeeRule, SettingKey, Settings, Transaction } from '../types.ts';
import { isValidAppVersion } from '../install-marker.ts';
import { isValidLocalDate } from '../../time/dates.ts';
import { ANALYTICS_CONSENT_VALUES, DEFAULT_SETTINGS, LEGACY_ANALYTICS_ENABLED_KEY, SETTING_STORAGE_KEYS } from '../types.ts';

export type EnvelopeRow = {
  id: string;
  name: string;
  emoji: string;
  sort_order: number;
  target_minor: number | null;
  archived_at: number | null;
  created_at: number;
  updated_at: number;
};

export type TransactionRow = {
  id: string;
  kind: string;
  amount_minor: number;
  envelope_id: string | null;
  payee: string | null;
  note: string | null;
  date: string;
  import_batch_id: string | null;
  import_hash: string | null;
  created_at: number;
  updated_at: number;
};

export type AssignmentRow = {
  id: string;
  envelope_id: string;
  month: string;
  amount_minor: number;
  transfer_group: string | null;
  created_at: number;
};

export type PayeeRuleRow = { payee_key: string; envelope_id: string; updated_at: number };
export type SettingRow = { key: string; value: string };

const num = (v: unknown): number => Number(v);
const numOrNull = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));
const strOrNull = (v: unknown): string | null => (v === null || v === undefined ? null : String(v));

export function envelopeFromRow(r: EnvelopeRow): Envelope {
  return {
    id: r.id,
    name: r.name,
    emoji: r.emoji,
    sortOrder: num(r.sort_order),
    targetMinor: numOrNull(r.target_minor),
    archivedAt: numOrNull(r.archived_at),
    createdAt: num(r.created_at),
    updatedAt: num(r.updated_at),
  };
}

export const ENVELOPE_COLUMNS = 'id, name, emoji, sort_order, target_minor, archived_at, created_at, updated_at';
export function envelopeParams(e: Envelope): SqlValue[] {
  return [e.id, e.name, e.emoji, e.sortOrder, e.targetMinor, e.archivedAt, e.createdAt, e.updatedAt];
}

export function transactionFromRow(r: TransactionRow): Transaction {
  return {
    id: r.id,
    kind: r.kind === 'income' ? 'income' : 'expense',
    amountMinor: num(r.amount_minor),
    envelopeId: strOrNull(r.envelope_id),
    payee: strOrNull(r.payee),
    note: strOrNull(r.note),
    date: r.date,
    importBatchId: strOrNull(r.import_batch_id),
    importHash: strOrNull(r.import_hash),
    createdAt: num(r.created_at),
    updatedAt: num(r.updated_at),
  };
}

export const TRANSACTION_COLUMNS =
  'id, kind, amount_minor, envelope_id, payee, note, date, import_batch_id, import_hash, created_at, updated_at';
export function transactionParams(t: Transaction): SqlValue[] {
  return [t.id, t.kind, t.amountMinor, t.envelopeId, t.payee, t.note, t.date, t.importBatchId, t.importHash, t.createdAt, t.updatedAt];
}

export function assignmentFromRow(r: AssignmentRow): Assignment {
  return {
    id: r.id,
    envelopeId: r.envelope_id,
    month: r.month,
    amountMinor: num(r.amount_minor),
    transferGroup: strOrNull(r.transfer_group),
    createdAt: num(r.created_at),
  };
}

export const ASSIGNMENT_COLUMNS = 'id, envelope_id, month, amount_minor, transfer_group, created_at';
export function assignmentParams(a: Assignment): SqlValue[] {
  return [a.id, a.envelopeId, a.month, a.amountMinor, a.transferGroup, a.createdAt];
}

export function payeeRuleFromRow(r: PayeeRuleRow): PayeeRule {
  return { payeeKey: r.payee_key, envelopeId: r.envelope_id, updatedAt: num(r.updated_at) };
}

/** Storage text of a setting value; null = delete the row (value is NOT NULL). */
export function serializeSetting<K extends SettingKey>(key: K, value: Settings[K]): string | null {
  const v: unknown = value;
  if (v === null || v === undefined) return null;
  switch (key) {
    case 'onboardingCompleted':
    case 'faceIdEnabled':
    case 'founder':
      return v === true ? '1' : '0';
    case 'lastReviewPromptAt':
      return String(Math.trunc(Number(v)));
    default:
      return String(v);
  }
}

const STORAGE_TO_KEY = new Map<string, SettingKey>(
  (Object.keys(SETTING_STORAGE_KEYS) as SettingKey[]).map((k) => [SETTING_STORAGE_KEYS[k], k]),
);

/** Settings rows → Settings (defaults for missing or malformed values; unknown keys ignored). */
export function parseSettings(rows: readonly SettingRow[]): Settings {
  const settings: Settings = { ...DEFAULT_SETTINGS };
  let consentStored = false;
  let legacyAnalyticsOff = false;
  for (const { key: storageKey, value } of rows) {
    if (storageKey === LEGACY_ANALYTICS_ENABLED_KEY) legacyAnalyticsOff = value === '0';
    const key = STORAGE_TO_KEY.get(storageKey);
    switch (key) {
      case 'currency':
        settings.currency = /^[A-Z]{3}$/.test(value) ? value : null;
        break;
      case 'onboardingCompleted':
      case 'faceIdEnabled':
      case 'founder':
        if (value === '1' || value === '0') settings[key] = value === '1';
        break;
      case 'analyticsConsent': {
        const consent = ANALYTICS_CONSENT_VALUES.find((c) => c === value);
        if (consent !== undefined) {
          settings.analyticsConsent = consent;
          consentStored = true;
        }
        break;
      }
      case 'installVersion':
        settings.installVersion = isValidAppVersion(value) ? value : null;
        break;
      case 'installDate':
        settings.installDate = isValidLocalDate(value) ? value : null;
        break;
      case 'lastReviewPromptAt': {
        const n = Number(value);
        settings.lastReviewPromptAt = value !== '' && Number.isFinite(n) ? n : null;
        break;
      }
      default:
        break;
    }
  }
  // Updating from 1.0.0: an explicit "off" there stays off (no consent sheet); anything else asks.
  if (!consentStored && legacyAnalyticsOff) settings.analyticsConsent = 'declined';
  return settings;
}
