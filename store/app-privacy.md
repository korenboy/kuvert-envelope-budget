# Kuvert — App Privacy answers (App Store Connect → App Privacy)

> **SUPERSEDED (2026-11-24). Do not enter these answers.** This file describes an intermediate
> PostHog build (Coarse Location, button taps, bucketed amounts, default on) that never shipped.
> 1.0.1 answers: `docs/APP_PRIVACY_1.0.1.md` → "1.0.1" table (4 types, no Coarse Location).
> 1.0.0 label (live): same file → "1.0.0" table.

Prepared 2026-11-10 for v1.0; updated 2026-11-14 for the free release (owner decision 2026-11-12:
no Pro, no in-app purchase, RevenueCat SDK removed). Based on the SDKs actually in the build:

| SDK | Version | What it sends off the device |
|---|---|---|
| `posthog-react-native` (PostHog, EU cloud) | 4.x | Usage events (screens, button taps, onboarding, `feature_used` with a fixed feature name), bucketed amounts only, random anonymous id, device/OS/app info. No IDFA, no `identify`, no session replay, no autocapture, GeoIP lookup off. Project setting "discard client IP data" must be ON (owner switch). |
| `@react-native-firebase/crashlytics` | 27.1 | Crash stack traces, non-fatal errors with a typed code, breadcrumbs (screen names, operation names), custom keys (`app_variant`, `envelope_count_bucket`, `locale`), device/OS info, Crashlytics installation ID. |
| Expo modules (SQLite, local-authentication, file-system, sharing, store-review, …) | SDK 58 | Nothing. Budget data, Face ID results and CSV files stay on the device. |

**UPDATE 2026-11-17 (branch `posthog-analytics`, NOT in the 1.0 binary under Apple review):** Firebase Analytics
is replaced by PostHog (EU cloud) for usage events; Crashlytics is unchanged. This file describes the build from
this branch. The 1.0 binary currently in review still uses Firebase Analytics, and the live Privacy Policy still
describes that. Do not deploy `site/` or change App Store Connect until the PostHog build ships.

There is no server of our own, no account, no ad SDK, no ATT prompt. Users can switch off analytics
and crash reporting in Settings → "Share anonymous usage data" (default on).

Sources checked: Firebase "App Store data collection" (firebase.google.com/docs/ios/app-store-data-collection),
Google Analytics "Prepare for Apple's App Store data disclosure requirements"
(support.google.com/analytics/answer/10285841).
Re-check them if an SDK is upgraded or a feature is added (e.g. Google Signals, AdSupport,
Remote Config). **v1.1 adds Kuvert Pro (RevenueCat + IAP): Purchases → Purchase History comes
back then** (see the `develop/v1.1` branch's copy of this file).

---

## 1. "Do you or your third-party partners collect data from this app?"

**Yes, we collect data from this app.**

## 2. Data types to select (PostHog build)

Recommended: select the same five types as before (conservative; matches `ios.privacyManifests` in
`app.config.ts`). Leave every other type unchecked (Purchases, Contact Info, Health & Fitness, Financial Info,
Location → Precise, Sensitive Info, Contacts, User Content, Browsing History, Search History,
Identifiers → User ID, Usage Data → Advertising Data / Other Usage Data, Diagnostics → Performance Data,
Other Data).

| Category → Type | Collected by |
|---|---|
| Location → **Coarse Location** | Conservative. PostHog GeoIP lookup is off (`disableGeoip`) and IP storage should be off ("Discard client IP data"); see the option below |
| Identifiers → **Device ID** | PostHog random anonymous id (file-persisted on the device), Crashlytics installation ID |
| Usage Data → **Product Interaction** | PostHog (screens, taps, onboarding steps, action types, `feature_used`) |
| Diagnostics → **Crash Data** | Crashlytics |
| Diagnostics → **Other Diagnostic Data** | Crashlytics (non-fatal error codes, breadcrumbs, custom keys); PostHog error type codes |

Option (owner's call, only after checking real events in PostHog): drop **Coarse Location** (select four
types) if events carry no `$geoip_*` properties and no stored IP (project setting "Discard client IP data"
ON). If either cannot be confirmed, keep Coarse Location. Over-declaring is safe; under-declaring is a
review risk.

Why not "Financial Info": budget amounts, balances, payees and notes never leave the device; analytics only
receives amount *buckets* (e.g. "50–200"), which are not the user's financial information.
Why not "Performance Data": no performance monitoring or MetricKit upload.
Why not "Purchases": v1.0 has no in-app purchase and no purchase SDK.
Why not "Identifiers → User ID": no account, no `identify`, no `setUserId`; the PostHog id is random and anonymous.
Why not "User Content / Other Usage Data": no free text is sent; there is no session replay and no screen
recording; taps are not autocaptured (only typed events).

## 3. Answers per data type

| Data type | Purposes (select) | Linked to the user's identity? | Used for tracking? |
|---|---|---|---|
| Coarse Location | **Analytics** | **No** | **No** |
| Device ID | **Analytics** | **No** | **No** |
| Product Interaction | **Analytics** | **No** | **No** |
| Crash Data | **App Functionality**, **Analytics** | **No** | **No** |
| Other Diagnostic Data | **App Functionality**, **Analytics** | **No** | **No** |

Do **not** select: Third-Party Advertising, Developer's Advertising or Marketing, Product Personalization,
Other Purposes.

"Not linked": no account, no email, no `identify`/`setUserId`. "No tracking": no IDFA (no AdSupport), no ad
networks, no data broker sharing, PostHog data is used only for our own analytics; no ATT prompt is needed.

## 4. Resulting label (what users will see)

- **Data Not Linked to You:** Location (coarse), Identifiers, Usage Data, Diagnostics.
- **Data Used to Track You:** none.
- **Data Linked to You:** none.

## 5. Keep in sync

- `site/privacy.html` (Privacy Policy URL) describes exactly this: budget data on device; anonymous usage
  events to PostHog Cloud EU (processor PostHog, Inc.); anonymous crash reports to Firebase Crashlytics
  (Google LLC); no session replay; no amounts/names; opt-out in Settings; contact `korenapps.support@gmail.com`.
  Effective 2026-11-17. Redeploy (`firebase deploy --only hosting`) only when the PostHog build ships.
- Release note for the owner: the privacy policy URL is shared by all versions. Deploying this text while the
  Firebase-Analytics 1.0 binary is live makes the policy inaccurate for that binary.
- PostHog project switches to confirm before shipping: Discard client IP data ON; session replay OFF;
  autocapture OFF; data region EU; a data processing agreement accepted (PostHog → Settings → Legal/DPA).

## 6. Inventory of what leaves the device (PostHog build)

- **SDKs that talk to a network:** `posthog-react-native` (`https://eu.i.posthog.com`) and
  `@react-native-firebase/{app,crashlytics}` (Crashlytics only). `@react-native-firebase/analytics` was
  removed. Re-run `pod install` and re-check `Podfile.lock` after the native rebuild.
- **PostHog client config** (`src/lib/analytics/posthog.ts`): `captureAppLifecycleEvents: false`,
  `enableSessionReplay: false`, no autocapture, no `identify`, `disableGeoip: true`, `defaultOptIn: false`
  until the persisted Settings choice is applied. Only params listed in `event-params.ts` are sent
  (`posthog-props.ts`, tested).
- **Requests the app makes itself:** PostHog and Crashlytics only. User-initiated: Privacy Policy link
  (Firebase Hosting `kuvert-app.web.app`), Terms link (apple.com), the mail composer (`mailto:`), the
  App Store review prompt (Apple).
- **Events:** the typed list in `docs/ANALYTICS.md` §3 (screen names, button ids, onboarding steps,
  bucketed amounts, counts, yes/no flags, `feature_used` with one of four fixed names, typed error codes).
  No amounts, names, payees, notes or dates. The founder marker stays on the device.
- **User properties (PostHog super properties):** `envelope_count_bucket`, `currency` (code),
  `app_language`, `onboarding_completed`, `app`, `environment`. **Crash keys (Crashlytics):** `app_variant`,
  `envelope_count_bucket`, `locale`. **Breadcrumbs:** screen names and operation names.
- **PostHog automatic data:** device/OS/app info and library version; the anonymous id. IP is not stored
  when "Discard client IP data" is ON.
- **Nothing else:** no `setUserId`, no IDFA, no ATT, no tracking domain.
