// Input validation shared by every backend (pure). Throws DataError with a typed code.
import { isValidAmount, isValidSignedAmount } from '../budget/checks.ts';
import { isValidLocalDate, isValidYearMonth } from '../time/dates.ts';
import { DataError } from './repositories.ts';
import type {
  AssignmentInput,
  Envelope,
  EnvelopePatch,
  Id,
  LocalDate,
  MinorUnits,
  MoveMoneyInput,
  NewEnvelopeInput,
  NewTransactionInput,
  SettingKey,
  Settings,
  Transaction,
  TransactionKind,
  TransactionPatch,
  YearMonth,
} from './types.ts';
import { ANALYTICS_CONSENT_VALUES, MAX_ENVELOPE_NAME_LENGTH, MAX_NOTE_LENGTH, MAX_PAYEE_LENGTH } from './types.ts';

/** Generous cap for one emoji (ZWJ sequences with skin tones can be ~11 UTF-16 units). */
export const MAX_EMOJI_LENGTH = 16;

function invalid(message: string): never {
  throw new DataError('invalid_input', message);
}

/** Length in user-perceived characters (code points), so an emoji counts once-ish, not twice. */
function charLength(text: string): number {
  return [...text].length;
}

export function validateEnvelopeName(name: unknown): string {
  if (typeof name !== 'string') invalid('name must be a string');
  const trimmed = name.replace(/\s+/g, ' ').trim();
  if (trimmed.length === 0) invalid('name is empty');
  if (charLength(trimmed) > MAX_ENVELOPE_NAME_LENGTH) invalid('name is too long');
  return trimmed;
}

export function validateEmoji(emoji: unknown): string {
  if (typeof emoji !== 'string') invalid('emoji must be a string');
  const trimmed = emoji.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_EMOJI_LENGTH) invalid('emoji is empty or too long');
  return trimmed;
}

/** 1..999,999,999 integer minor units. */
export function validateAmount(amount: unknown): MinorUnits {
  if (typeof amount !== 'number' || !Number.isInteger(amount)) invalid('amount must be an integer');
  if (!isValidAmount(amount)) throw new DataError('amount_out_of_range');
  return amount;
}

/** Signed, non-zero, |amount| ≤ 999,999,999. */
export function validateSignedAmount(amount: unknown): MinorUnits {
  if (typeof amount !== 'number' || !Number.isInteger(amount)) invalid('amount must be an integer');
  if (!isValidSignedAmount(amount)) throw new DataError('amount_out_of_range');
  return amount;
}

/** null/undefined = no target; otherwise a valid amount. */
export function validateTarget(target: unknown): MinorUnits | null {
  if (target === null || target === undefined) return null;
  return validateAmount(target);
}

/** Trimmed text or null when empty; too long → invalid_input. */
export function normalizeOptionalText(text: unknown, maxLength: number, field: string): string | null {
  if (text === null || text === undefined) return null;
  if (typeof text !== 'string') invalid(`${field} must be a string`);
  const trimmed = text.trim();
  if (trimmed.length === 0) return null;
  if (charLength(trimmed) > maxLength) invalid(`${field} is too long`);
  return trimmed;
}

export function validateLocalDate(date: unknown): LocalDate {
  if (!isValidLocalDate(date)) invalid('date must be a valid YYYY-MM-DD');
  return date;
}

export function validateYearMonth(month: unknown): YearMonth {
  if (!isValidYearMonth(month)) invalid('month must be a valid YYYY-MM');
  return month;
}

export function validateNewEnvelope(input: NewEnvelopeInput): { name: string; emoji: string; targetMinor: MinorUnits | null } {
  return { name: validateEnvelopeName(input.name), emoji: validateEmoji(input.emoji), targetMinor: validateTarget(input.targetMinor) };
}

/** Applies a validated patch to an envelope (does not touch updatedAt). */
export function applyEnvelopePatch(envelope: Envelope, patch: EnvelopePatch): Envelope {
  return {
    ...envelope,
    name: patch.name === undefined ? envelope.name : validateEnvelopeName(patch.name),
    emoji: patch.emoji === undefined ? envelope.emoji : validateEmoji(patch.emoji),
    targetMinor: patch.targetMinor === undefined ? envelope.targetMinor : validateTarget(patch.targetMinor),
  };
}

export type ValidTransaction = {
  kind: TransactionKind;
  amountMinor: MinorUnits;
  envelopeId: Id | null;
  payee: string | null;
  note: string | null;
  date: LocalDate;
};

/**
 * Field checks without the envelope lookup: kind, amount, date, payee 0..60, note 0..200,
 * expense has an envelope id, income has none. Call assertExpenseEnvelope afterwards.
 */
export function validateTransactionFields(input: NewTransactionInput): ValidTransaction {
  if (input.kind !== 'expense' && input.kind !== 'income') invalid('kind must be expense or income');
  const amountMinor = validateAmount(input.amountMinor);
  const date = validateLocalDate(input.date);
  const payee = normalizeOptionalText(input.payee, MAX_PAYEE_LENGTH, 'payee');
  const note = normalizeOptionalText(input.note, MAX_NOTE_LENGTH, 'note');
  if (input.kind === 'income') {
    if (input.envelopeId !== null && input.envelopeId !== undefined) invalid('income has no envelope');
    return { kind: 'income', amountMinor, envelopeId: null, payee, note, date };
  }
  if (typeof input.envelopeId !== 'string' || input.envelopeId.length === 0) invalid('expense needs an envelope');
  return { kind: 'expense', amountMinor, envelopeId: input.envelopeId, payee, note, date };
}

/**
 * The envelope of an expense must exist and be active. `keepEnvelopeId` (editing) allows the
 * transaction's current envelope even when it was archived since.
 */
export function assertExpenseEnvelope(envelope: Envelope | null | undefined, keepEnvelopeId?: Id | null): void {
  if (envelope === null || envelope === undefined) invalid('envelope does not exist');
  if (envelope.archivedAt !== null && envelope.id !== keepEnvelopeId) invalid('envelope is archived');
}

/**
 * Merges a patch into an existing transaction. Switching to income clears the envelope unless
 * the patch sets one (which then fails validation).
 */
export function mergeTransactionPatch(existing: Transaction, patch: TransactionPatch): NewTransactionInput {
  const kind = patch.kind ?? existing.kind;
  let envelopeId = patch.envelopeId === undefined ? existing.envelopeId : patch.envelopeId;
  if (kind === 'income' && patch.envelopeId === undefined) envelopeId = null;
  return {
    kind,
    amountMinor: patch.amountMinor ?? existing.amountMinor,
    envelopeId,
    payee: patch.payee === undefined ? existing.payee : patch.payee,
    note: patch.note === undefined ? existing.note : patch.note,
    date: patch.date ?? existing.date,
  };
}

/** Envelope used by an assignment or a move must exist and be active. */
export function assertAssignableEnvelope(envelope: Envelope | null | undefined): void {
  if (envelope === null || envelope === undefined) throw new DataError('not_found', 'envelope does not exist');
  if (envelope.archivedAt !== null) invalid('envelope is archived');
}

/** Validates a batch; zero amounts are dropped (repository contract). */
export function validateAssignmentInputs(inputs: readonly AssignmentInput[]): AssignmentInput[] {
  const result: AssignmentInput[] = [];
  for (const input of inputs) {
    if (input.amountMinor === 0) continue;
    if (typeof input.envelopeId !== 'string' || input.envelopeId.length === 0) invalid('assignment needs an envelope');
    result.push({ envelopeId: input.envelopeId, month: validateYearMonth(input.month), amountMinor: validateSignedAmount(input.amountMinor) });
  }
  return result;
}

export function validateMove(input: MoveMoneyInput): MoveMoneyInput {
  const month = validateYearMonth(input.month);
  const amountMinor = validateAmount(input.amountMinor);
  if (input.fromEnvelopeId === input.toEnvelopeId) throw new DataError('same_envelope');
  return { fromEnvelopeId: input.fromEnvelopeId, toEnvelopeId: input.toEnvelopeId, month, amountMinor };
}

const CURRENCY_CODE = /^[A-Z]{3}$/;

/** Type-checks a settings value for its key. */
export function validateSetting<K extends SettingKey>(key: K, value: Settings[K]): Settings[K] {
  const v: unknown = value;
  switch (key) {
    case 'currency':
      if (v !== null && (typeof v !== 'string' || !CURRENCY_CODE.test(v))) invalid('currency must be an ISO 4217 code');
      break;
    case 'lastReviewPromptAt':
      if (v !== null && (typeof v !== 'number' || !Number.isFinite(v))) invalid('lastReviewPromptAt must be epoch ms');
      break;
    case 'founder':
    case 'installVersion':
    case 'installDate':
      // Founder marker: written only by settings.markInstall, never through set().
      invalid(`${key} is written only by markInstall`);
      break;
    case 'analyticsConsent':
      if (!ANALYTICS_CONSENT_VALUES.some((c) => c === v)) invalid('analyticsConsent must be unset, accepted or declined');
      break;
    case 'onboardingCompleted':
    case 'faceIdEnabled':
      if (typeof v !== 'boolean') invalid(`${key} must be a boolean`);
      break;
    default:
      invalid('unknown setting');
  }
  return value;
}

/** reorder(): ids must be distinct, existing and active. Returns the full active order (missing ones appended). */
export function resolveReorder(orderedIds: readonly Id[], activeInCurrentOrder: readonly Envelope[], all: ReadonlyMap<Id, Envelope>): Id[] {
  const seen = new Set<Id>();
  for (const id of orderedIds) {
    if (seen.has(id)) invalid('duplicate id in reorder');
    seen.add(id);
    const envelope = all.get(id);
    if (envelope === undefined) throw new DataError('not_found', 'envelope does not exist');
    if (envelope.archivedAt !== null) invalid('cannot reorder an archived envelope');
  }
  return [...orderedIds, ...activeInCurrentOrder.map((e) => e.id).filter((id) => !seen.has(id))];
}
