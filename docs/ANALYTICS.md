# Kuvert — Analytics & Crash Reporting Spec

Goal: always know where users get stuck and what to fix. Every screen, every button, every
onboarding step, every paywall impression, every purchase / cancel / error sends an event.

Stack: Firebase Analytics + Crashlytics through React Native Firebase. All calls go through one
typed module, `src/lib/analytics`, never `@react-native-firebase/*` directly from UI code.

## 1. Privacy rules (hard rules)

- Never log amounts, envelope names, payees, notes, dates of transactions or free text.
  Amounts are only ever sent as **buckets** (see §5).
- No user id, no email, no IDFA, no ATT prompt. `setUserId` is never called.
- Settings → "Share anonymous usage data" (default on). Off ⇒
  `analytics().setAnalyticsCollectionEnabled(false)` and
  `crashlytics().setCrashlyticsCollectionEnabled(false)`, persisted in `settings`, applied at
  startup before the first event.
- Firebase Analytics: disable ad personalization signals (`setAnalyticsCollectionEnabled` stays
  for usage only; set `analytics_default_allow_ad_personalization_signals = false` (RNFirebase `firebase.json` key; corrected 2026-11-04) and
  `google_analytics_adid_collection_enabled = false` via the RNFirebase `firebase.json` config).

## 2. Implementation rules

- `src/lib/analytics/events.ts` defines a **typed union** of all events and their params. The only
  logging function is `track(event)`. A node test checks every event and param against Firebase
  limits: event names ≤ 40 chars, `[a-z0-9_]`, not starting with a reserved prefix (`firebase_`,
  `google_`, `ga_`); ≤ 25 params; param names ≤ 40 chars; string values ≤ 100 chars.
- Adapters: `firebase` (production), `console` (`__DEV__` without Firebase config), `memory`
  (tests). Selected once at startup.
- **Screen views**: one hook in the root layout logs `screen_view` (`logScreenView`) on every
  route change with `screen_name` = route name (e.g. `envelopes`, `envelope_detail`, `paywall`).
  Sheets also count as screens (`add_transaction_sheet`, `assign_sheet`, `move_money_sheet`,
  `edit_envelope_sheet`).
- **Buttons**: every pressable component requires `analyticsId` (TypeScript-enforced) and logs
  `button_tap { button_id, screen_name }`. `button_id` is snake_case and stable (e.g.
  `home_assign`, `paywall_unlock`, `onboarding_currency_continue`).
- **Crashlytics**: on startup set custom keys `app_variant`, `is_pro`, `envelope_count_bucket`,
  `locale`. Wrap the app in an error boundary that calls `recordError` and shows a friendly screen.
  Every caught error that is shown to the user also calls `recordError` with its typed code.
  Add `crashlytics().log()` breadcrumbs for navigation and data operations (no user data).
- Debugging: document in README how to enable Firebase DebugView
  (`-FIRDebugEnabled` launch argument in the Xcode scheme of the dev build).

## 3. Events

Automatic (Firebase): `first_open`, `session_start`, `app_update`, `os_update`, `app_remove`
(Android only), `screen_view` (we send it manually, auto screen reporting disabled).

### 3.1 Onboarding
| Event | Params |
|---|---|
| `onboarding_start` | — |
| `onboarding_step_view` | `step` (`welcome`\|`currency`\|`envelopes`\|`starting_amount`\|`assign`\|`done`), `step_index` |
| `onboarding_step_complete` | `step`, `step_index`, `duration_ms` |
| `onboarding_step_skip` | `step`, `step_index` |
| `onboarding_back` | `from_step` |
| `onboarding_currency_selected` | `currency`, `changed_from_default` (bool) |
| `onboarding_envelopes_selected` | `count`, `template_count`, `custom_count`, `hit_free_limit` (bool) |
| `onboarding_starting_amount` | `amount_bucket`, `skipped` (bool) |
| `onboarding_assign_done` | `envelopes_funded`, `used_fill_evenly` (bool), `rta_left_bucket` |
| `onboarding_complete` | `duration_ms`, `envelope_count` |

### 3.2 Paywall & purchases
| Event | Params |
|---|---|
| `paywall_view` | `source` (`onboarding`\|`envelope_limit`\|`history_limit`\|`face_id`\|`csv_export`\|`settings`\|`home_banner`), `price_loaded` (bool) |
| `paywall_close` | `source`, `time_on_screen_ms` |
| `pro_feature_blocked` | `feature` (`unlimited_envelopes`\|`full_history`\|`face_id_lock`\|`csv_export`\|`csv_import`\|`recurring`\|`widgets`) |
| `purchase_start` | `source`, `product_id` |
| `purchase_success` | `source`, `product_id`, `price` (number), `currency` — also `logPurchase` |
| `purchase_cancel` | `source`, `product_id` |
| `purchase_fail` | `source`, `product_id`, `error_code` |
| `purchase_pending` | `source`, `product_id` (Ask to Buy / SCA) |
| `restore_start` | `source` |
| `restore_success` | `source`, `had_pro` (bool) |
| `restore_fail` | `source`, `error_code` |
| `offerings_load_fail` | `error_code` |

### 3.3 Envelopes & money
| Event | Params |
|---|---|
| `envelope_create` | `source` (`onboarding`\|`home`\|`settings`), `from_template` (bool), `has_target` (bool), `envelope_count` |
| `envelope_edit` | `changed_name`, `changed_emoji`, `changed_target` (bools) |
| `envelope_archive` | `had_balance` (bool) |
| `envelope_unarchive` | — |
| `envelope_delete` | — |
| `envelope_reorder` | — |
| `assign_open` | `source` (`home_card`\|`envelope_detail`\|`onboarding`) |
| `assign_complete` | `envelopes_changed`, `used_fill_to_target` (bool), `used_fill_all` (bool), `amount_bucket`, `rta_after_negative` (bool) |
| `assign_cancel` | `envelopes_changed` |
| `fill_to_target_tap` | `scope` (`one`\|`all`), `result` (`filled`\|`partial`\|`no_money`\|`nothing_to_fill` — already at target) |
| `move_money` | `source`, `amount_bucket`, `covered_overspend` (bool) |
| `month_navigate` | `direction` (`prev`\|`next`), `months_from_current` |
| `overspent_visible` | `count` (once per month view) |
| `rta_negative_visible` | — (once per month view) |

### 3.4 Transactions
| Event | Params |
|---|---|
| `transaction_sheet_open` | `source` (`fab_home`\|`fab_transactions`\|`envelope_detail`\|`edit`) |
| `transaction_add` | `kind` (`expense`\|`income`), `source`, `amount_bucket`, `has_payee`, `has_note`, `date_is_today` (bools), `envelope_auto_selected` (bool), `duration_ms` |
| `transaction_edit` | `kind`, `changed_amount`, `changed_envelope`, `changed_date` (bools) |
| `transaction_delete` | `kind` |
| `transaction_sheet_abandon` | `had_amount` (bool), `duration_ms` |
| `transactions_filter` | `filter` (`all`\|`expense`\|`income`) |

### 3.5 Settings & misc
| Event | Params |
|---|---|
| `settings_change` | `setting` (`currency`\|`face_id`\|`analytics`), `value` (non-personal string) |
| `face_id_unlock` | `success` (bool) |
| `csv_export` | `rows_bucket`, `success` (bool) |
| `archived_view` | `count` |
| `contact_tap` | — |
| `rate_prompt_shown` | `trigger` |
| `privacy_policy_open` / `terms_open` | `source` |
| `button_tap` | `button_id`, `screen_name` |
| `error_shown` | `code`, `screen_name` |
| `db_error` | `operation`, `code` |

`analytics` off: log `settings_change {setting: analytics, value: off}` **before** disabling.

## 4. User properties

`is_pro` (`true`/`false`), `envelope_count_bucket` (`0`, `1-5`, `6-10`, `11-20`, `21+`),
`currency`, `app_language`, `onboarding_completed`, `analytics_build` (`dev`/`prod`).

## 5. Buckets

`amount_bucket` uses the budget currency's major units: `0-10`, `10-50`, `50-200`, `200-1k`,
`1k-5k`, `5k+`. `rows_bucket`: `0`, `1-50`, `51-500`, `500+`. Pure function in
`src/lib/analytics/buckets.ts` with tests.

## 6. Key funnels (build these in Firebase → Explore → Funnel)

1. **Activation**: `first_open` → `onboarding_start` → `onboarding_step_complete(step=currency)` →
   `…(envelopes)` → `…(starting_amount)` → `…(assign)` → `onboarding_complete` →
   first `transaction_add` → `session_start` on day 1–7.
   *Question it answers:* which onboarding step loses people?
2. **Monetization**: `paywall_view` → `purchase_start` → `purchase_success`, broken down by
   `source`. *Answers:* which trigger sells; is the price/paywall the problem (`paywall_close`
   time) or the store sheet (`purchase_cancel`/`purchase_fail`)?
3. **Limit → upgrade**: `pro_feature_blocked` → `paywall_view` → `purchase_success`, by `feature`.
4. **Core habit**: weekly users with ≥ 3 `transaction_add`; monthly users with ≥ 1
   `assign_complete`. *Answers:* do people keep budgeting after week 1?
5. **Friction**: `transaction_sheet_abandon` / `transaction_sheet_open`, `assign_cancel` /
   `assign_open`, `error_shown` by `code`, Crashlytics crash-free users ≥ 99.5%.

## 7. Weekly checklist for the owner

1. Crashlytics: new issues, crash-free users.
2. Funnel 1: biggest drop step → fix that screen first.
3. Funnel 2 by `source`: paywall conversion; `purchase_fail` codes.
4. `error_shown` top codes.
5. Retention cohort (Firebase → Retention).
