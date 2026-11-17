// Runtime tables mirroring the typed event union in events.ts, for the schema test (Firebase
// limits). Pure module. TypeScript fails when a table drifts from the union:
// - EVENT_PARAMS lists exactly the param names of each event (extra names fail `satisfies`,
//   missing names fail `ParamsComplete`).
// - The *_VALUES records list every literal of the enumerated param types.
import type {
  AmountBucket,
  AnalyticsEventName,
  AssignOpenSource,
  DbOperation,
  EnvelopeCountBucket,
  EnvelopeCreateSource,
  EventParams,
  LinkSource,
  MoveMoneySource,
  OnboardingStep,
  RateTrigger,
  RowsBucket,
  ScreenName,
  SettingName,
  TransactionFilter,
  TransactionSheetSource,
  UsedFeature,
  UserProperties,
} from './events.ts';

type ParamNamesOf<N extends AnalyticsEventName> = [EventParams<N>] extends [never]
  ? readonly []
  : readonly (keyof EventParams<N> & string)[];

export const EVENT_PARAMS = {
  onboarding_start: [],
  onboarding_step_view: ['step', 'step_index'],
  onboarding_step_complete: ['step', 'step_index', 'duration_ms'],
  onboarding_step_skip: ['step', 'step_index'],
  onboarding_back: ['from_step'],
  onboarding_currency_selected: ['currency', 'changed_from_default'],
  onboarding_envelopes_selected: ['count', 'template_count', 'custom_count'],
  onboarding_starting_amount: ['amount_bucket', 'skipped'],
  onboarding_assign_done: ['envelopes_funded', 'used_fill_evenly', 'rta_left_bucket'],
  onboarding_complete: ['duration_ms', 'envelope_count'],
  envelope_create: ['source', 'from_template', 'has_target', 'envelope_count'],
  envelope_edit: ['changed_name', 'changed_emoji', 'changed_target'],
  envelope_archive: ['had_balance'],
  envelope_unarchive: [],
  envelope_delete: [],
  envelope_reorder: [],
  assign_open: ['source'],
  assign_complete: ['envelopes_changed', 'used_fill_to_target', 'used_fill_all', 'amount_bucket', 'rta_after_negative'],
  assign_cancel: ['envelopes_changed'],
  fill_to_target_tap: ['scope', 'result'],
  move_money: ['source', 'amount_bucket', 'covered_overspend'],
  month_navigate: ['direction', 'months_from_current'],
  overspent_visible: ['count'],
  rta_negative_visible: [],
  transaction_sheet_open: ['source'],
  transaction_add: [
    'kind',
    'source',
    'amount_bucket',
    'has_payee',
    'has_note',
    'date_is_today',
    'envelope_auto_selected',
    'duration_ms',
  ],
  transaction_edit: ['kind', 'changed_amount', 'changed_envelope', 'changed_date'],
  transaction_delete: ['kind'],
  transaction_sheet_abandon: ['had_amount', 'duration_ms'],
  transaction_filter: ['filter'],
  settings_change: ['setting', 'value'],
  face_id_unlock: ['success'],
  csv_export: ['rows_bucket', 'success'],
  feature_used: ['feature'],
  archived_view: ['count'],
  contact_tap: [],
  rate_prompt_shown: ['trigger'],
  privacy_policy_open: ['source'],
  terms_open: ['source'],
  button_tap: ['button_id', 'screen_name'],
  error_shown: ['code', 'screen_name'],
  db_error: ['operation', 'code'],
} as const satisfies { [N in AnalyticsEventName]: ParamNamesOf<N> };

type Listed<N extends AnalyticsEventName> = (typeof EVENT_PARAMS)[N][number];
type MissingParams = {
  [N in AnalyticsEventName]: [EventParams<N>] extends [never] ? never : Exclude<keyof EventParams<N>, Listed<N>>;
}[AnalyticsEventName];
type AssertNever<T extends never> = T;
/** Compile-time check: every param of every event is listed in EVENT_PARAMS. */
export type ParamsComplete = AssertNever<MissingParams>;

type ValuesOf<T extends string> = Record<T, true>;

/** Every string literal that can be sent as a param value (enumerated params). */
export const PARAM_VALUE_TABLES = {
  onboarding_step: { welcome: true, currency: true, envelopes: true, starting_amount: true, assign: true, done: true } satisfies ValuesOf<OnboardingStep>,
  used_feature: {
    face_id_lock: true,
    csv_export: true,
    envelopes_over_10: true,
    history_over_2_months: true,
  } satisfies ValuesOf<UsedFeature>,
  amount_bucket: { '0-10': true, '10-50': true, '50-200': true, '200-1k': true, '1k-5k': true, '5k+': true } satisfies ValuesOf<AmountBucket>,
  rows_bucket: { '0': true, '1-50': true, '51-500': true, '500+': true } satisfies ValuesOf<RowsBucket>,
  envelope_count_bucket: { '0': true, '1-5': true, '6-10': true, '11-20': true, '21+': true } satisfies ValuesOf<EnvelopeCountBucket>,
  envelope_create_source: { onboarding: true, home: true, settings: true } satisfies ValuesOf<EnvelopeCreateSource>,
  assign_open_source: { home_card: true, envelope_detail: true, onboarding: true } satisfies ValuesOf<AssignOpenSource>,
  move_money_source: { assign_sheet: true, envelope_detail: true, archive_sheet: true, overspent_badge: true } satisfies ValuesOf<MoveMoneySource>,
  transaction_sheet_source: { fab_home: true, fab_transactions: true, envelope_detail: true, edit: true } satisfies ValuesOf<TransactionSheetSource>,
  transaction_filter: { all: true, expense: true, income: true } satisfies ValuesOf<TransactionFilter>,
  setting_name: { currency: true, face_id: true, analytics: true } satisfies ValuesOf<SettingName>,
  link_source: { settings: true, onboarding: true } satisfies ValuesOf<LinkSource>,
  rate_trigger: { transactions_milestone: true, settings: true } satisfies ValuesOf<RateTrigger>,
  db_operation: {
    open: true,
    migrate: true,
    load: true,
    envelope_write: true,
    transaction_write: true,
    assignment_write: true,
    settings_write: true,
    reset: true,
    seed: true,
  } satisfies ValuesOf<DbOperation>,
  screen_name: {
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
  } satisfies ValuesOf<ScreenName>,
  kind: { expense: true, income: true } satisfies ValuesOf<'expense' | 'income'>,
  fill_scope: { one: true, all: true } satisfies ValuesOf<'one' | 'all'>,
  fill_result: { filled: true, partial: true, no_money: true, nothing_to_fill: true } satisfies ValuesOf<'filled' | 'partial' | 'no_money' | 'nothing_to_fill'>,
  direction: { prev: true, next: true } satisfies ValuesOf<'prev' | 'next'>,
  setting_value: { on: true, off: true } satisfies ValuesOf<'on' | 'off'>,
  boolean: { true: true, false: true } satisfies ValuesOf<'true' | 'false'>,
} as const;

/** User property names (ANALYTICS §4). */
export const USER_PROPERTY_NAMES = {
  envelope_count_bucket: true,
  currency: true,
  app_language: true,
  onboarding_completed: true,
  app: true,
  environment: true,
} as const satisfies Record<keyof UserProperties, true>;
