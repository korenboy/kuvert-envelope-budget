// Every analytics event from docs/ANALYTICS.md §3, as a closed typed union. CONTRACT (lead).
// The only way to log is track(event) from src/lib/analytics. Event names and params are fixed
// by the owner's 1.0.1 catalog (+ feature_used, SPEC §5): adding one needs the owner.
// Allowed param values: enum strings, booleans, small integers, bucket labels. Never amounts,
// envelope names, payees, notes, transaction dates or any text the user typed.
// The runtime copy of this union (what is actually allowed through) is schema.ts.
import type { AppErrorCode } from '../errors/index.ts';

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

/**
 * feature_used {feature}: features that are free in v1.0 and are candidates for Pro in v1.1,
 * measured so the v1.1 pricing is based on real use. `envelopes_over_10` = an active envelope
 * beyond the 10th was created or restored; `history_over_2_months` = a month more than 2 months
 * before the current one was opened. Thresholds in buckets.ts.
 */
export type UsedFeature = 'face_id_lock' | 'csv_export' | 'envelopes_over_10' | 'history_over_2_months';

export const USED_FEATURES: readonly UsedFeature[] = ['face_id_lock', 'csv_export', 'envelopes_over_10', 'history_over_2_months'];

/** Where the user said yes to analytics. */
export type ConsentSource = 'first_launch' | 'settings';

/** setting_changed {setting}. `analytics` is never sent: on = consent_accepted, off = nothing. */
export type SettingName = 'currency' | 'face_id';

/** Screens and sheets for screen_viewed {screen}. Sheets count as screens (ANALYTICS §2). */
export type ScreenName =
  | 'onboarding_welcome'
  | 'onboarding_currency'
  | 'onboarding_envelopes'
  | 'onboarding_add_own_sheet'
  | 'onboarding_starting_amount'
  | 'onboarding_assign'
  | 'onboarding_done'
  | 'envelopes'
  | 'envelope_detail'
  | 'transactions'
  | 'settings'
  | 'archived_envelopes'
  | 'currency_picker'
  | 'add_transaction_sheet'
  | 'edit_transaction_sheet'
  | 'assign_sheet'
  | 'move_money_sheet'
  | 'new_envelope_sheet'
  | 'edit_envelope_sheet'
  | 'archive_envelope_sheet'
  | 'envelope_picker_sheet'
  | 'lock_screen'
  | 'error_screen'
  | 'dev_gallery';

export type AnalyticsEvent =
  // App & consent
  | { name: 'app_opened'; params: { envelope_count_bucket: EnvelopeCountBucket } }
  | { name: 'consent_accepted'; params: { source: ConsentSource } }
  // Onboarding
  | { name: 'onboarding_started' }
  | { name: 'onboarding_step_viewed'; params: { step: OnboardingStep } }
  | { name: 'onboarding_completed' }
  | { name: 'onboarding_skipped'; params: { step: OnboardingStep } }
  // Envelopes & money
  | { name: 'envelope_created'; params: { envelope_count_bucket: EnvelopeCountBucket } }
  | { name: 'envelope_edited' }
  | { name: 'envelope_archived_or_deleted' }
  | { name: 'income_added' }
  | { name: 'funds_assigned_to_envelope' }
  | { name: 'expense_added'; params: { has_note: boolean } }
  | { name: 'transfer_between_envelopes' }
  | { name: 'transaction_edited' }
  | { name: 'transaction_deleted' }
  // Screens & settings
  | { name: 'screen_viewed'; params: { screen: ScreenName } }
  | { name: 'settings_opened' }
  | { name: 'setting_changed'; params: { setting: SettingName; value?: boolean } }
  // Errors
  | { name: 'error_shown'; params: { code: AppErrorCode } }
  // v1.1 Pro candidates (SPEC §5 [DECIDED], kept by the owner 2026-11-23)
  | { name: 'feature_used'; params: { feature: UsedFeature } };

export type AnalyticsEventName = AnalyticsEvent['name'];

/** Params of one event by name (never for events without params). */
export type EventParams<N extends AnalyticsEventName> =
  Extract<AnalyticsEvent, { name: N }> extends { params: infer P } ? P : never;

/**
 * Super properties registered on the PostHog client once, before the first event. Nothing else
 * is registered: no person properties, no identify.
 */
export type SuperProperties = {
  /** Constant, tells this app's events apart in a shared PostHog project. */
  app: 'kuvert';
  /** From EXPO_PUBLIC_APP_ENV (EAS build profile); 'development' when unset. */
  environment: AppEnvironment;
  /** Marketing version ('1.0.1'). */
  app_version: string;
  /** Build number (CFBundleVersion). */
  build_number: string;
};

export type AppEnvironment = 'development' | 'preview' | 'production';

/** Crashlytics custom keys set at startup (ANALYTICS §2). Only sent after consent. */
export type CrashKeys = {
  app_variant: 'development' | 'production';
  envelope_count_bucket: EnvelopeCountBucket;
  locale: string;
};
