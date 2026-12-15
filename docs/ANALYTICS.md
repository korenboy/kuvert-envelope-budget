# Kuvert — Analytics & Crash Reporting Spec (1.0.1)

Goal: know where people get stuck and what to fix, with **opt-in** consent and nothing that
identifies a person or describes their money.

Stack (owner decisions 2026-11-17 and 2026-11-23): **PostHog** (EU cloud, `https://eu.i.posthog.com`)
for product analytics, **Firebase Crashlytics** for crashes. Firebase Analytics is not in the app.
All calls go through one typed module, `src/lib/analytics` (`track`, `trackScreen`, `recordError`,
`breadcrumb`, `setCrashKeys`); `posthog-react-native` and `@react-native-firebase/*` are imported
only inside `src/lib/analytics/` (enforced by `src/__checks__/no-firebase-in-ui.test.ts`).

v1.0.x is the free release: no Pro, paywall or purchase events (they live on `develop/v1.1`).

## 1. Consent (hard rules)

- One local state, settings key `analytics_consent`: `unset` (default) | `accepted` | `declined`.
  Updating from 1.0.0: a stored `analytics_enabled = '0'` (the user had turned analytics off)
  reads as `declined`; otherwise `unset`.
- **Consent sheet** (`src/app/consent.tsx`): shown while the state is `unset`, i.e. on the first
  launch and on the first launch after updating from 1.0.0, **before onboarding**. Title "Help
  improve Kuvert", body text in `common:consent.body`, then one line naming the recipients
  (`common:consent.recipients`: PostHog (EU), Firebase Crashlytics; owner decision 2026-12-01), two buttons with the same variant and size:
  "No thanks" and "Allow". The app behaves the same for both answers. Between the text and the
  buttons sits a "Privacy Policy" link (`analyticsId` `consent_privacy_policy`, role link) that
  opens the same page as Settings via `useOpenPrivacyPolicy`; it is not a choice, sends no event,
  and the sheet stays in place. Only the recipients line names third parties.
- **Native Crashlytics switch** (`plugins/crashlytics-consent-sync.ts`, applied by app.config.ts):
  before `FirebaseApp.configure()` the AppDelegate resets React Native Firebase's saved
  `crashlytics_auto_collection_enabled` once per install (1.0.0 wrote `true`), and removes
  Crashlytics' own sticky copy and empties the GoogleDataTransport upload queue
  (`Caches/google-sdks-events`) unless that preference is `true` (written by the JS consent after
  "Allow"). It is the first statement of `didFinishLaunching`, ahead of FirebaseApp.configure() and
  of GDT's upload timer (~0.5 s after process start). Without it an updated app would start
  Crashlytics natively before the consent sheet and upload events 1.0.0 had queued.
- **Settings** → Privacy → "Share anonymous usage & crash data" (one-line hint), same state.
- **Accept** (sheet or Settings): PostHog client created + `optIn()` + super properties registered,
  Crashlytics `setCrashlyticsCollectionEnabled(true)`, state saved, then `consent_accepted {source}`.
- **Decline / withdraw**: state saved, PostHog `optOut()` + queued events deleted + `reset()`
  (anonymous id and properties forgotten), Crashlytics collection off + `deleteUnsentReports()`.
  **No event is sent** for a decline or withdrawal.
- **Before consent nothing leaves the device** (except the 1.0.0 upgrade window, below): the analytics client drops every call while the
  state is `unset` or `declined` (calls made before the state is read are buffered, then flushed
  only for `accepted`, otherwise dropped). The PostHog SDK is not even constructed until the first
  opt-in, so it makes no network request. `consent_shown` and "declined" are intentionally not events.
- **Crashlytics is OFF at native level on every launch without consent**: `firebase.json`
  `react-native.crashlytics_auto_collection_enabled: false` and Info.plist
  `FirebaseCrashlyticsCollectionEnabled: false`, plus the AppDelegate consent sync (below), which
  runs first in `didFinishLaunching`. `FIREBASE_ANALYTICS_COLLECTION_DEACTIVATED: true`; both
  `GoogleService-Info*.plist` files have `IS_ANALYTICS_ENABLED = false` (checked by `config.test.ts`).
- **Native timing.** JS `setCrashlyticsCollectionEnabled` only saves React Native Firebase's
  preference; the native SDK picks it up at the next start. Allow in launch N: reports are kept on
  the device, collection and upload start in launch N+1. Withdraw in launch N: JS non-fatals stop at
  once (JS gate), native Crashlytics stops at launch N+1, where the consent sync also empties the
  GoogleDataTransport queue and JS deletes unsent reports. The JS startup hook no longer writes the
  native switch (a kill between "off" and "on" used to cost the next launch its crash reports).
  The error boundary never opens the gate from the native switch (a native "off" keeps it off,
  "on" is ignored).
- Decline/withdraw disables collection first, then saves; a fast Allow → No thanks ends disabled
  (only the latest call changes the gate).
- Unreadable settings (storage failure): nothing is sent that run and no consent sheet is shown.
- A save failure on the consent sheet shows the error alert but sends nothing (no consent yet).

## 2. Property rules (hard rules)

- Event names are a **closed union** (`events.ts`) and each event has an allowed-properties
  schema (`schema.ts`). At runtime `sanitizeEvent` drops unknown events, unknown properties and
  any value outside the property's rule, before any backend (or the dev console) sees it.
- Allowed value types: enum strings (including bucket labels) and booleans. (Small integers are
  allowed by policy; no event uses one yet.)
- **Never** send amounts (not even bucketed), envelope names, payees/merchants, notes, transaction
  dates, free text or any user-entered string. No `identify()`, no user id, no email, no IDFA, no
  ATT prompt. Person profiles are off (`personProfiles: 'never'`).
- PostHog client options (`posthogClientOptions` in `posthog.ts`, pinned by a test):
  `defaultOptIn: false`, `captureAppLifecycleEvents: false`, `enableSessionReplay: false` (no
  replay plugin installed), `disableGeoip: true`, `personProfiles: 'never'`,
  `preloadFeatureFlags: false`, `disableRemoteFeatureFlags: true`, `sendFeatureFlagEvent: false`,
  `disableSurveys: true`, `setDefaultPersonProperties: false`, `errorTracking.autocapture: false`.
  No `PostHogProvider` (so no touch or screen autocapture and no `usePostHog()`).
- Owner switches in the PostHog project: discard client IP data ON, session replay OFF,
  autocapture OFF, exception autocapture OFF.

## 3. Event catalog

Owner catalog for 1.0.1 + `feature_used` (kept by the owner on 2026-11-23, SPEC §5). Adding an
event needs the owner.

| Event | Properties | Sent when (code) |
|---|---|---|
| `app_opened` | `envelope_count_bucket` (`0`\|`1-5`\|`6-10`\|`11-20`\|`21+`) | once per cold launch, when the envelope count is loaded (`AnalyticsBootstrap`); on the first launch it is dropped at startup (no consent yet), so "Allow" on the consent sheet sends one right after `consent_accepted` |
| `consent_accepted` | `source` (`first_launch`\|`settings`) | "Allow" on the consent sheet / Settings toggle turned on (`useAnalyticsConsent`) |
| `onboarding_started` | — | Welcome step mounts (`use-onboarding-flow` `start`) |
| `onboarding_step_viewed` | `step` (`welcome`\|`currency`\|`envelopes`\|`starting_amount`\|`assign`\|`done`) | every time a step gets focus |
| `onboarding_skipped` | `step` (`starting_amount`\|`assign`) | "Skip" on Starting amount (sends `starting_amount` and `assign`) or on Assign |
| `onboarding_completed` | — | onboarding saved on the Done step |
| `envelope_created` | `envelope_count_bucket` (count after the create) | New envelope sheet saved; once per envelope when onboarding saves |
| `envelope_edited` | — | Edit envelope sheet saved with a change |
| `envelope_archived_or_deleted` | — | Archive sheet confirmed; envelope deleted from its detail screen |
| `income_added` | — | Add transaction sheet saved as income |
| `expense_added` | `has_note` (bool) | Add transaction sheet saved as expense |
| `funds_assigned_to_envelope` | — | Assign sheet saved; Move money from Ready to Assign to an envelope; onboarding saved with assignments |
| `transfer_between_envelopes` | — | Move money envelope → envelope; archive with balance moved to another envelope |
| `transaction_edited` | — | Edit transaction sheet saved |
| `transaction_deleted` | — | transaction deleted from the edit sheet |
| `screen_viewed` | `screen` (enum `ScreenName`, §4) | every route change (`useScreenTracking`), in-screen sheets on open, lock screen, error screen |
| `settings_opened` | — | Settings tab gets focus |
| `setting_changed` | `setting` (`currency`\|`face_id`), `value` (bool, `face_id` only) | currency picked; Face ID lock on/off. Analytics consent is never a `setting_changed` |
| `error_shown` | `code` (enum `AppErrorCode`) | every error shown to the user (`useReportError`, error boundary) |
| `feature_used` | `feature` (`face_id_lock`\|`csv_export`\|`envelopes_over_10`\|`history_over_2_months`) | Face ID lock turned on; CSV export reached the share sheet; >10 active envelopes after a create/restore/onboarding; a month >2 back opened or a transaction that old scrolled into view |

Not sent (no event in the catalog): Move money envelope → Ready to Assign, restoring an archived
envelope, reordering, month navigation, filters, Face ID unlock, CSV export itself, contact/rate/
privacy/terms links, button taps, a separate storage-error event (a storage error shown to the user
is still `error_shown {storage_failed}`; Crashlytics also gets `db_<operation>`). Inline money errors
in the Assign rows are reported when Save/Continue is blocked, not while typing, so repeated taps
repeat `error_shown`.

## 4. Screens (`screen_viewed.screen`)

`onboarding_welcome`, `onboarding_currency`, `onboarding_envelopes`, `onboarding_add_own_sheet`,
`onboarding_starting_amount`, `onboarding_assign`, `onboarding_done`, `envelopes`,
`envelope_detail`, `transactions`, `settings`, `archived_envelopes`, `currency_picker`,
`add_transaction_sheet`, `edit_transaction_sheet`, `assign_sheet`, `move_money_sheet`,
`new_envelope_sheet`, `edit_envelope_sheet`, `archive_envelope_sheet`, `envelope_picker_sheet`,
`lock_screen`, `error_screen`, `dev_gallery`. The consent sheet has no screen name (it is shown
before consent).

## 5. Super properties and environments

Registered on the PostHog client right after each opt-in, before the first event:
`app` = `kuvert`, `environment`, `app_version` (marketing version, e.g. `1.0.1`), `build_number`.

`environment` comes from `EXPO_PUBLIC_APP_ENV`, set per EAS build profile in `eas.json`:
`development` (development + development-simulator), `preview`, `production`. Unset or unknown →
`development`. The free PostHog plan has one project: filter dashboards on
`environment = production` and `app = kuvert`.

Keys: `EXPO_PUBLIC_POSTHOG_KEY` (required, else PostHog is a silent no-op) and
`EXPO_PUBLIC_POSTHOG_HOST` (default `https://eu.i.posthog.com`) from `.env` locally (see
`.env.example`) and EAS environment variables for builds. Never in code.

Development builds (`__DEV__`): nothing goes to PostHog unless `EXPO_PUBLIC_POSTHOG_IN_DEV=1`.
Every sanitized event is logged to the console: `[analytics] send …` when it would be sent,
`[analytics] NOT sent (consent not accepted) …` otherwise.

The PostHog SDK also adds its own device/app properties to every event (see
`docs/APP_PRIVACY_1.0.1.md`).

## 6. Crashlytics

Only after consent. Custom keys `app_variant`, `envelope_count_bucket`, `locale`; breadcrumbs for
navigation and data operations (no user data); non-fatal errors keep only the typed code
(`toReportableError` strips messages). Root error boundary records the error and shows a friendly
screen. If the app crashes before the consent was read, the native switch (off at launch, except the 1.0.0 upgrade window) decides.

## 7. Funnels (PostHog → Product analytics)

1. **Activation**: `consent_accepted` → `onboarding_started` → `onboarding_step_viewed` by `step`
   → `onboarding_completed` → first `expense_added`. Note: only users who allowed analytics are
   counted, so absolute numbers are a sample.
2. **Pro candidates**: users with ≥ 1 `feature_used`, broken down by `feature`.
3. **Core habit**: weekly users with ≥ 3 `expense_added`; monthly users with ≥ 1
   `funds_assigned_to_envelope`.
4. **Friction**: `error_shown` by `code`; Crashlytics crash-free users ≥ 99.5%.

## 8. Retention

Must match `site/privacy.html` (lines 100 and 112).

| Data | Retention | Status |
|------|-----------|--------|
| PostHog usage events (1.0.1+) | up to 1 year | **To confirm** in the PostHog project settings (stated in `site/privacy.html:100`, not yet checked there) |
| Firebase Crashlytics reports | at most 90 days | Fixed by Google, not configurable |
| Firebase Analytics data from 1.0.0 | at most 14 months (event and user data) | Verified in the GA console (property `kuvert-app`), 2026-12-07 |

Google Signals is disabled (verified 2026-12-07). Firebase Analytics is no longer in the app (1.0.1+);
the 14 months only cover data already collected by 1.0.0.
