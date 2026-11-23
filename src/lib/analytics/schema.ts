// Runtime schema of every analytics event: the allowed properties of each event and the values
// each property may take. Pure module. The client runs every track() call through
// sanitizeEvent() before any backend sees it: unknown events are dropped, unknown properties and
// values outside the schema are removed. TypeScript fails when this table drifts from the
// typed union in events.ts (missing or extra events, missing or extra properties, enum literals).
import { APP_ERROR_CODES, type AppErrorCode } from '../errors/index.ts';
import type {
  AnalyticsEventName,
  ConsentSource,
  EnvelopeCountBucket,
  EventParams,
  OnboardingStep,
  ScreenName,
  SettingName,
  UsedFeature,
} from './events.ts';

/**
 * A property is an enum string (incl. bucket labels) or a boolean. (Small integers are allowed by
 * the privacy rules too; add an `int` rule with bounds when an event first needs one.)
 */
export type PropertyRule = { readonly type: 'enum'; readonly values: readonly string[] } | { readonly type: 'boolean' };

/** Values as sent to a backend after sanitizing. */
export type WireValue = string | boolean;
export type WireParams = Record<string, WireValue>;

/** Every literal of T, checked for completeness by `Record<T, true>`. */
function oneOf<T extends string>(values: Record<T, true>): PropertyRule {
  return { type: 'enum', values: Object.keys(values) };
}

const BOOLEAN: PropertyRule = { type: 'boolean' };

const ENVELOPE_COUNT_BUCKET = oneOf<EnvelopeCountBucket>({ '0': true, '1-5': true, '6-10': true, '11-20': true, '21+': true });

const ONBOARDING_STEP = oneOf<OnboardingStep>({
  welcome: true,
  currency: true,
  envelopes: true,
  starting_amount: true,
  assign: true,
  done: true,
});

const SCREEN = oneOf<ScreenName>({
  onboarding_welcome: true,
  onboarding_currency: true,
  onboarding_envelopes: true,
  onboarding_add_own_sheet: true,
  onboarding_starting_amount: true,
  onboarding_assign: true,
  onboarding_done: true,
  envelopes: true,
  envelope_detail: true,
  transactions: true,
  settings: true,
  archived_envelopes: true,
  currency_picker: true,
  add_transaction_sheet: true,
  edit_transaction_sheet: true,
  assign_sheet: true,
  move_money_sheet: true,
  new_envelope_sheet: true,
  edit_envelope_sheet: true,
  archive_envelope_sheet: true,
  envelope_picker_sheet: true,
  lock_screen: true,
  error_screen: true,
  dev_gallery: true,
});

const ERROR_CODE: PropertyRule = { type: 'enum', values: APP_ERROR_CODES satisfies readonly AppErrorCode[] };

type RulesOf<N extends AnalyticsEventName> = [EventParams<N>] extends [never]
  ? Record<string, never>
  : { readonly [K in keyof Required<EventParams<N>>]: PropertyRule };

export const EVENT_SCHEMA = {
  app_opened: { envelope_count_bucket: ENVELOPE_COUNT_BUCKET },
  consent_accepted: { source: oneOf<ConsentSource>({ first_launch: true, settings: true }) },
  onboarding_started: {},
  onboarding_step_viewed: { step: ONBOARDING_STEP },
  onboarding_completed: {},
  onboarding_skipped: { step: ONBOARDING_STEP },
  envelope_created: { envelope_count_bucket: ENVELOPE_COUNT_BUCKET },
  envelope_edited: {},
  envelope_archived_or_deleted: {},
  income_added: {},
  funds_assigned_to_envelope: {},
  expense_added: { has_note: BOOLEAN },
  transfer_between_envelopes: {},
  transaction_edited: {},
  transaction_deleted: {},
  screen_viewed: { screen: SCREEN },
  settings_opened: {},
  setting_changed: { setting: oneOf<SettingName>({ currency: true, face_id: true }), value: BOOLEAN },
  error_shown: { code: ERROR_CODE },
  feature_used: {
    feature: oneOf<UsedFeature>({ face_id_lock: true, csv_export: true, envelopes_over_10: true, history_over_2_months: true }),
  },
} as const satisfies { readonly [N in AnalyticsEventName]: RulesOf<N> };

function valueAllowed(rule: PropertyRule, value: unknown): value is WireValue {
  return rule.type === 'enum' ? typeof value === 'string' && rule.values.includes(value) : typeof value === 'boolean';
}

/**
 * What may be sent for one event: null when the event is not in the schema (dropped), else only
 * the declared properties whose value matches their rule. Never throws.
 */
export function sanitizeEvent(name: unknown, params: unknown): { name: AnalyticsEventName; params: WireParams } | null {
  if (typeof name !== 'string' || !Object.prototype.hasOwnProperty.call(EVENT_SCHEMA, name)) return null;
  const eventName = name as AnalyticsEventName;
  const rules: Readonly<Record<string, PropertyRule>> = EVENT_SCHEMA[eventName];
  const out: WireParams = {};
  if (params !== null && typeof params === 'object') {
    for (const [key, rule] of Object.entries(rules)) {
      const value = (params as Record<string, unknown>)[key];
      if (valueAllowed(rule, value)) out[key] = value;
    }
  }
  return { name: eventName, params: out };
}
