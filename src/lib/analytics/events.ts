// Every analytics event from docs/ANALYTICS.md §3, as a typed union. CONTRACT (lead).
// The only way to log is track(event) from src/lib/analytics. Never put amounts, envelope
// names, payees, notes, transaction dates or free text in a param: amounts go through buckets.
// Booleans are sent to Firebase as the strings 'true' / 'false' (adapter's job).

export type AmountBucket = '0-10' | '10-50' | '50-200' | '200-1k' | '1k-5k' | '5k+';
export type RowsBucket = '0' | '1-50' | '51-500' | '500+';
export type EnvelopeCountBucket = '0' | '1-5' | '6-10' | '11-20' | '21+';

export type OnboardingStep = 'welcome' | 'currency' | 'envelopes' | 'starting_amount' | 'assign' | 'done';

export const ONBOARDING_STEPS: readonly OnboardingStep[] = [
  'welcome',
  'currency',
  'envelopes',
  'starting_amount',
  'assign',
  'done',
];

export type PaywallSource =
  | 'onboarding'
  | 'envelope_limit'
  | 'history_limit'
  | 'face_id'
  | 'csv_export'
  | 'settings'
  | 'home_banner';

export const PAYWALL_SOURCES: readonly PaywallSource[] = [
  'onboarding',
  'envelope_limit',
  'history_limit',
  'face_id',
  'csv_export',
  'settings',
  'home_banner',
];

export type ProFeatureParam =
  | 'unlimited_envelopes'
  | 'full_history'
  | 'face_id_lock'
  | 'csv_export'
  | 'csv_import'
  | 'recurring'
  | 'widgets';

/** Typed purchase / restore / offerings error codes (sent as error_code). */
export type PurchaseErrorCode =
  | 'network'
  | 'store_problem'
  | 'not_allowed'
  | 'product_unavailable'
  | 'already_owned'
  | 'invalid_receipt'
  | 'configuration'
  | 'offerings_empty'
  | 'unknown';

export type EnvelopeCreateSource = 'onboarding' | 'home' | 'settings';
export type AssignOpenSource = 'home_card' | 'envelope_detail' | 'onboarding';
export type MoveMoneySource = 'assign_sheet' | 'envelope_detail' | 'archive_sheet' | 'overspent_badge';
export type TransactionSheetSource = 'fab_home' | 'fab_transactions' | 'envelope_detail' | 'edit';
export type TransactionFilter = 'all' | 'expense' | 'income';
export type SettingName = 'currency' | 'face_id' | 'analytics';
export type LinkSource = 'settings' | 'paywall' | 'onboarding';
export type RateTrigger = 'transactions_milestone' | 'settings';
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
 * Screen names for screen_view (and button_tap.screen_name). Routes and sheets.
 * Sheets count as screens (ANALYTICS §2).
 */
export type ScreenName =
  | 'onboarding_welcome'
  | 'onboarding_currency'
  | 'onboarding_envelopes'
  | 'onboarding_starting_amount'
  | 'onboarding_assign'
  | 'onboarding_done'
  | 'envelopes'
  | 'envelope_detail'
  | 'transactions'
  | 'settings'
  | 'archived_envelopes'
  | 'currency_picker'
  | 'paywall'
  | 'add_transaction_sheet'
  | 'edit_transaction_sheet'
  | 'assign_sheet'
  | 'move_money_sheet'
  | 'new_envelope_sheet'
  | 'edit_envelope_sheet'
  | 'archive_envelope_sheet'
  | 'lock_screen'
  | 'error_screen'
  | 'dev_gallery';

export type AnalyticsEvent =
  // 3.1 Onboarding
  | { name: 'onboarding_start' }
  | { name: 'onboarding_step_view'; params: { step: OnboardingStep; step_index: number } }
  | { name: 'onboarding_step_complete'; params: { step: OnboardingStep; step_index: number; duration_ms: number } }
  | { name: 'onboarding_step_skip'; params: { step: OnboardingStep; step_index: number } }
  | { name: 'onboarding_back'; params: { from_step: OnboardingStep } }
  | { name: 'onboarding_currency_selected'; params: { currency: string; changed_from_default: boolean } }
  | {
      name: 'onboarding_envelopes_selected';
      params: { count: number; template_count: number; custom_count: number; hit_free_limit: boolean };
    }
  | { name: 'onboarding_starting_amount'; params: { amount_bucket: AmountBucket; skipped: boolean } }
  | {
      name: 'onboarding_assign_done';
      params: { envelopes_funded: number; used_fill_evenly: boolean; rta_left_bucket: AmountBucket };
    }
  | { name: 'onboarding_complete'; params: { duration_ms: number; envelope_count: number } }
  // 3.2 Paywall & purchases
  | { name: 'paywall_view'; params: { source: PaywallSource; price_loaded: boolean } }
  | { name: 'paywall_close'; params: { source: PaywallSource; time_on_screen_ms: number } }
  | { name: 'pro_feature_blocked'; params: { feature: ProFeatureParam } }
  | { name: 'purchase_start'; params: { source: PaywallSource; product_id: string } }
  | { name: 'purchase_success'; params: { source: PaywallSource; product_id: string; price: number; currency: string } }
  | { name: 'purchase_cancel'; params: { source: PaywallSource; product_id: string } }
  | { name: 'purchase_fail'; params: { source: PaywallSource; product_id: string; error_code: PurchaseErrorCode } }
  | { name: 'purchase_pending'; params: { source: PaywallSource; product_id: string } }
  | { name: 'restore_start'; params: { source: PaywallSource } }
  | { name: 'restore_success'; params: { source: PaywallSource; had_pro: boolean } }
  | { name: 'restore_fail'; params: { source: PaywallSource; error_code: PurchaseErrorCode } }
  | { name: 'offerings_load_fail'; params: { error_code: PurchaseErrorCode } }
  // 3.3 Envelopes & money
  | {
      name: 'envelope_create';
      params: { source: EnvelopeCreateSource; from_template: boolean; has_target: boolean; envelope_count: number };
    }
  | { name: 'envelope_edit'; params: { changed_name: boolean; changed_emoji: boolean; changed_target: boolean } }
  | { name: 'envelope_archive'; params: { had_balance: boolean } }
  | { name: 'envelope_unarchive' }
  | { name: 'envelope_delete' }
  | { name: 'envelope_reorder' }
  | { name: 'assign_open'; params: { source: AssignOpenSource } }
  | {
      name: 'assign_complete';
      params: {
        envelopes_changed: number;
        used_fill_to_target: boolean;
        used_fill_all: boolean;
        amount_bucket: AmountBucket;
        rta_after_negative: boolean;
      };
    }
  | { name: 'assign_cancel'; params: { envelopes_changed: number } }
  | { name: 'fill_to_target_tap'; params: { scope: 'one' | 'all'; result: 'filled' | 'partial' | 'no_money' | 'nothing_to_fill' } }
  | { name: 'move_money'; params: { source: MoveMoneySource; amount_bucket: AmountBucket; covered_overspend: boolean } }
  | { name: 'month_navigate'; params: { direction: 'prev' | 'next'; months_from_current: number } }
  | { name: 'overspent_visible'; params: { count: number } }
  | { name: 'rta_negative_visible' }
  // 3.4 Transactions
  | { name: 'transaction_sheet_open'; params: { source: TransactionSheetSource } }
  | {
      name: 'transaction_add';
      params: {
        kind: 'expense' | 'income';
        source: TransactionSheetSource;
        amount_bucket: AmountBucket;
        has_payee: boolean;
        has_note: boolean;
        date_is_today: boolean;
        envelope_auto_selected: boolean;
        duration_ms: number;
      };
    }
  | {
      name: 'transaction_edit';
      params: { kind: 'expense' | 'income'; changed_amount: boolean; changed_envelope: boolean; changed_date: boolean };
    }
  | { name: 'transaction_delete'; params: { kind: 'expense' | 'income' } }
  | { name: 'transaction_sheet_abandon'; params: { had_amount: boolean; duration_ms: number } }
  | { name: 'transactions_filter'; params: { filter: TransactionFilter } }
  // 3.5 Settings & misc
  | { name: 'settings_change'; params: { setting: SettingName; value: string } }
  | { name: 'face_id_unlock'; params: { success: boolean } }
  | { name: 'csv_export'; params: { rows_bucket: RowsBucket; success: boolean } }
  | { name: 'archived_view'; params: { count: number } }
  | { name: 'contact_tap' }
  | { name: 'rate_prompt_shown'; params: { trigger: RateTrigger } }
  | { name: 'privacy_policy_open'; params: { source: LinkSource } }
  | { name: 'terms_open'; params: { source: LinkSource } }
  | { name: 'button_tap'; params: { button_id: string; screen_name: ScreenName } }
  | { name: 'error_shown'; params: { code: string; screen_name: ScreenName } }
  | { name: 'db_error'; params: { operation: DbOperation; code: string } };

export type AnalyticsEventName = AnalyticsEvent['name'];

/** Params of one event by name (never for events without params). */
export type EventParams<N extends AnalyticsEventName> =
  Extract<AnalyticsEvent, { name: N }> extends { params: infer P } ? P : never;

/**
 * Every event name, for the schema test. `satisfies` makes TypeScript fail when an event is
 * added to the union but not here (or vice versa).
 */
export const EVENT_NAMES = {
  onboarding_start: true,
  onboarding_step_view: true,
  onboarding_step_complete: true,
  onboarding_step_skip: true,
  onboarding_back: true,
  onboarding_currency_selected: true,
  onboarding_envelopes_selected: true,
  onboarding_starting_amount: true,
  onboarding_assign_done: true,
  onboarding_complete: true,
  paywall_view: true,
  paywall_close: true,
  pro_feature_blocked: true,
  purchase_start: true,
  purchase_success: true,
  purchase_cancel: true,
  purchase_fail: true,
  purchase_pending: true,
  restore_start: true,
  restore_success: true,
  restore_fail: true,
  offerings_load_fail: true,
  envelope_create: true,
  envelope_edit: true,
  envelope_archive: true,
  envelope_unarchive: true,
  envelope_delete: true,
  envelope_reorder: true,
  assign_open: true,
  assign_complete: true,
  assign_cancel: true,
  fill_to_target_tap: true,
  move_money: true,
  month_navigate: true,
  overspent_visible: true,
  rta_negative_visible: true,
  transaction_sheet_open: true,
  transaction_add: true,
  transaction_edit: true,
  transaction_delete: true,
  transaction_sheet_abandon: true,
  transactions_filter: true,
  settings_change: true,
  face_id_unlock: true,
  csv_export: true,
  archived_view: true,
  contact_tap: true,
  rate_prompt_shown: true,
  privacy_policy_open: true,
  terms_open: true,
  button_tap: true,
  error_shown: true,
  db_error: true,
} as const satisfies Record<AnalyticsEventName, true>;

/** User properties (ANALYTICS §4). */
export type UserProperties = {
  is_pro: 'true' | 'false';
  envelope_count_bucket: EnvelopeCountBucket;
  currency: string;
  app_language: string;
  onboarding_completed: 'true' | 'false';
  analytics_build: 'dev' | 'prod';
};

/** Crashlytics custom keys set at startup (ANALYTICS §2). */
export type CrashKeys = {
  app_variant: 'development' | 'production';
  is_pro: boolean;
  envelope_count_bucket: EnvelopeCountBucket;
  locale: string;
};
