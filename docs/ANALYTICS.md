# Kuvert — Analytics & Crash Reporting Spec

Goal: always know where users get stuck and what to fix. Every screen, every button, every
onboarding step, every use of a v1.1 Pro-candidate feature and every error sends an event.

v1.0 is the free release (owner decision 2026-11-12): no Pro, no paywall, no purchases, so there
are no paywall/purchase events and no `is_pro` property. They return with Kuvert Pro in v1.1
(branch `develop/v1.1`).

Stack (changed 2026-11-17, owner decision): **PostHog** (EU cloud, `https://eu.i.posthog.com`) for product
analytics, **Firebase Crashlytics** for crashes. Firebase Analytics is removed. All calls go through one
typed module, `src/lib/analytics`, never `posthog-react-native` or `@react-native-firebase/*` directly
from UI code. Every new screen or action needs an event, through `track` / `trackScreen` only.

## 1. Privacy rules (hard rules)

- Never log amounts, envelope names, payees, notes, dates of transactions or free text.
  Amounts are only ever sent as **buckets** (see §5).
- No user id, no email, no IDFA, no ATT prompt. `setUserId` is never called.
- Settings → "Share anonymous usage data" (default on). Off ⇒ PostHog `optOut()` and
  `crashlytics().setCrashlyticsCollectionEnabled(false)`, persisted in `settings`, applied at
  startup before the first event (calls are buffered until then).
- PostHog client config (in `posthog.ts` only): no session replay, no autocapture (touches, screens),
  no app lifecycle events, no `identify` (random anonymous id only), `disableGeoip: true`.
  Only params listed for the event in `event-params.ts` are sent (`posthog-props.ts`, tested).
  Owner switches in the PostHog project settings: discard client IP data ON, session replay OFF.
- The key and host come from `EXPO_PUBLIC_POSTHOG_KEY` / `EXPO_PUBLIC_POSTHOG_HOST` (`.env`, see
  `.env.example`; EAS environment variables for builds). Never in code.

## 2. Implementation rules

- `src/lib/analytics/events.ts` defines a **typed union** of all events and their params. The only
  logging function is `track(event)`. A node test checks every event and param against analytics
  limits (kept strict so names stay portable): event names ≤ 40 chars, `[a-z0-9_]`, not starting with a reserved prefix (`firebase_`,
  `google_`, `ga_`); ≤ 25 params; param names ≤ 40 chars; string values ≤ 100 chars.
- Adapters: `posthog` (events, screens, user properties), `firebase` (Crashlytics only), `console`
  (`__DEV__` mirror), `memory` (tests), `noop`. Selected once at startup. In `__DEV__` nothing goes to
  PostHog unless `EXPO_PUBLIC_POSTHOG_IN_DEV=1`, so dev data never mixes with production.
- **Screen views**: one hook in the root layout logs `screen_viewed {screen_name}` (PostHog) on every
  route change with `screen_name` = route name (e.g. `envelopes`, `envelope_detail`, `settings`).
  Sheets also count as screens (`add_transaction_sheet`, `assign_sheet`, `move_money_sheet`,
  `edit_envelope_sheet`, `onboarding_add_own_sheet`, `envelope_picker_sheet`); in-screen sheets call
  `trackScreen` when they open.
- **Inline money errors** in the Assign rows: when Save/Next is blocked, every invalid row is reported
  (`error_shown` + `recordError`), not while typing.
- `sheet_backdrop`: `button_tap` id for tapping outside a sheet to dismiss it.
- **Buttons**: every pressable component requires `analyticsId` (TypeScript-enforced) and logs
  `button_tap { button_id, screen_name }`. `button_id` is snake_case and stable (e.g.
  `home_assign`, `settings_export_csv`, `onboarding_currency_continue`).
- **Crashlytics**: on startup set custom keys `app_variant`, `envelope_count_bucket`,
  `locale`. Wrap the app in an error boundary that calls `recordError` and shows a friendly screen.
  Every caught error that is shown to the user also calls `recordError` with its typed code.
  Add `crashlytics().log()` breadcrumbs for navigation and data operations (no user data).
- Debugging: in `__DEV__` every event, screen and property is logged to the console as
  `[analytics] ...` (run `npm run ios:sim`). To check delivery, start with
  `EXPO_PUBLIC_POSTHOG_IN_DEV=1` and open PostHog → Activity (live events).

## 3. Events

No automatic events: lifecycle and screen autocapture are off. Screens are sent manually as
`screen_viewed {screen_name}`.

### 3.1 Onboarding
| Event | Params |
|---|---|
| `onboarding_start` | — |
| `onboarding_step_view` | `step` (`welcome`\|`currency`\|`envelopes`\|`starting_amount`\|`assign`\|`done`), `step_index` |
| `onboarding_step_complete` | `step`, `step_index`, `duration_ms` |
| `onboarding_step_skip` | `step`, `step_index` |
| `onboarding_back` | `from_step` |
| `onboarding_currency_selected` | `currency`, `changed_from_default` (bool) |
| `onboarding_envelopes_selected` | `count`, `template_count`, `custom_count` |
| `onboarding_starting_amount` | `amount_bucket`, `skipped` (bool) |
| `onboarding_assign_done` | `envelopes_funded`, `used_fill_evenly` (bool), `rta_left_bucket` |
| `onboarding_complete` | `duration_ms`, `envelope_count` |

### 3.2 Paywall & purchases
None in v1.0 (free release). `paywall_view`, `paywall_close`, `pro_feature_blocked`,
`purchase_*`, `restore_*` and `offerings_load_fail` are defined on the `develop/v1.1` branch.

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
| `transaction_filter` | `filter` (`all`\|`expense`\|`income`) |

### 3.5 Settings & misc
| Event | Params |
|---|---|
| `settings_change` | `setting` (`currency`\|`face_id`\|`analytics`), `value` (non-personal string) |
| `face_id_unlock` | `success` (bool) |
| `csv_export` | `rows_bucket`, `success` (bool) |
| `feature_used` | `feature` (`face_id_lock`\|`csv_export`\|`envelopes_over_10`\|`history_over_2_months`) — enum only, never amounts, names or free text. Fired when: Face ID lock is turned on (after authentication); a CSV export reached the share sheet; an envelope is created or restored (or onboarding finishes) with more than 10 active envelopes; a month more than 2 months before the current one is opened with the month arrows (each time), or a transaction that old scrolls into view on the Transactions tab (once per visit). Thresholds in `src/lib/analytics/buckets.ts`. Purpose: measure the v1.1 Pro candidates while they are free. |
| `archived_view` | `count` |
| `contact_tap` | — |
| `rate_prompt_shown` | `trigger` |
| `privacy_policy_open` / `terms_open` | `source` |
| `button_tap` | `button_id`, `screen_name` |
| `error_shown` | `code`, `screen_name` |
| `db_error` | `operation`, `code` |

`analytics` off: log `settings_change {setting: analytics, value: off}` **before** disabling.

## 4. User properties

`envelope_count_bucket` (`0`, `1-5`, `6-10`, `11-20`, `21+`),
`currency`, `app_language`, `onboarding_completed`, `app` (always `kuvert`) and `environment` (`dev`/`prod`).
`environment` replaces the old `analytics_build` (same values), so nothing is duplicated. Both are PostHog super
properties registered at startup, before any event (calls are ordered in the client buffer), so every event
carries them. The free PostHog plan has one project: filter dashboards by `environment = prod` and
`app = kuvert`; development builds only reach PostHog with `EXPO_PUBLIC_POSTHOG_IN_DEV=1`.

## 5. Buckets

`amount_bucket` uses the budget currency's major units: `0-10`, `10-50`, `50-200`, `200-1k`,
`1k-5k`, `5k+`. `rows_bucket`: `0`, `1-50`, `51-500`, `500+`. Pure function in
`src/lib/analytics/buckets.ts` with tests.

## 6. Key funnels (build these in PostHog → Product analytics → Funnels)

1. **Activation**: `first_open` → `onboarding_start` → `onboarding_step_complete(step=currency)` →
   `…(envelopes)` → `…(starting_amount)` → `…(assign)` → `onboarding_complete` →
   first `transaction_add` → `session_start` on day 1–7.
   *Question it answers:* which onboarding step loses people?
2. **Pro candidates** (input for v1.1 pricing): users with ≥ 1 `feature_used`, broken down by
   `feature`, as a share of weekly users. *Answers:* which free features people actually use, so
   v1.1's Pro bundle (and the founders it grandfathers) is based on data.
3. **Core habit**: weekly users with ≥ 3 `transaction_add`; monthly users with ≥ 1
   `assign_complete`. *Answers:* do people keep budgeting after week 1?
4. **Friction**: `transaction_sheet_abandon` / `transaction_sheet_open`, `assign_cancel` /
   `assign_open`, `error_shown` by `code`, Crashlytics crash-free users ≥ 99.5%.

## 7. Weekly checklist for the owner

1. Crashlytics: new issues, crash-free users.
2. Funnel 1: biggest drop step → fix that screen first.
3. Funnel 2: `feature_used` by `feature`.
4. `error_shown` top codes.
5. Retention cohort (PostHog → Retention).
