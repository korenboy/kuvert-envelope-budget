# Kuvert 1.0.1 — data the app sends (facts from the code)

Derived from the code on branch `posthog-analytics` (2026-11-23, SDK check 2026-11-24). Facts
only: what leaves the device, to whom, and when. Input for App Store Connect → App Privacy.
Anything marked **[unverified]** was not confirmed from code; it needs a network capture on a
device (for example Proxyman / Charles on a TestFlight build).

## Without consent (state `unset` or `declined`)

- **PostHog**: no events. The SDK is not constructed, so no request is made (`src/lib/analytics/posthog.ts`).
- **Crashlytics**: no crash reports. Collection is off natively on every launch
  (`firebase.json` `crashlytics_auto_collection_enabled: false`, Info.plist
  `FirebaseCrashlyticsCollectionEnabled: false`); crash reports kept on the device while off are
  deleted (`deleteUnsentReports`) when consent is not `accepted`.
- **Firebase Sessions** (linked as a dependency of `FirebaseCrashlytics` in SPM): sends nothing
  while no subscriber has data collection on (`FirebaseSessions.swift`: `guard
  isAnyDataCollectionEnabled`; Crashlytics is the only subscriber).
- **Upgrade window (1.0.0 → 1.0.1):** 1.0.0 saved "Crashlytics collection on" on the device, and the
  Firebase library gives that saved value precedence over `firebase.json`
  (`RNFBSharedUtilsConfig.swift`). So on the first launch of 1.0.1 Crashlytics may start natively
  ON. JS turns it off at startup, before any screen renders (`disableNativeAtStartup`); the window
  is native start → JS start. A crash inside that window can be reported once, and Firebase
  Sessions may send one session-start event in the same window **[unverified]**. New installs are
  off from the first launch. The error boundary never treats a native "on" as consent.
- 1.0.0 users who had switched sharing off: the stored `analytics_enabled = 0` reads as `declined`
  (`src/lib/data/sqlite/rows.ts`), so 1.0.1 does not ask again and sends no events or crash reports. 1.0.0 users who
  left it on: `unset`, the consent sheet shows.
- The Firebase SDK core (Firebase app + Installations + Crashlytics) is still linked and configured
  from `GoogleService-Info.plist`. Whether Firebase Installations/Sessions make any request with
  Crashlytics collection off could not be verified (needs a Release/TestFlight device capture) **[unverified]**.
- Unrelated to analytics, on user action only: the Privacy Policy link opens
  `https://kuvert-app.web.app/privacy.html` (Firebase Hosting) in an in-app browser; Terms opens
  apple.com; "Contact" opens the Mail app with the support address.

## With consent (`accepted`)

### 1. PostHog (EU cloud, `https://eu.i.posthog.com`, or `EXPO_PUBLIC_POSTHOG_HOST`)

Checked against `posthog-react-native` **4.87.0** and `@posthog/core` **1.68.0** in `node_modules`
(TypeScript sources from the shipped source maps). Our options: `src/lib/analytics/posthog.ts`
`posthogClientOptions` (pinned by a test).

#### Requests

| Request | When | Content |
|---|---|---|
| `GET https://eu-assets.i.posthog.com/array/<project token>/config` | Once when the client is created (`initAfterStorage` → `reloadRemoteConfigAsync`), i.e. on "Allow" and on every cold launch while consent is `accepted`. Not gated by opt-in/opt-out, only by `disabled`; we never construct the client without consent. No retry. | No body. Headers: `Content-Type: application/json`, `User-Agent: posthog-react-native/4.87.0`. The project token is in the URL. The server sees the IP. |
| `POST https://eu.i.posthog.com/batch/` | When 20 events are queued (`flushAt` default 20) or 10 s after the last event (`flushInterval` default 10000 ms); we set neither, so the defaults apply. Also on every app-state change (foreground/background), with an empty queue no request. | JSON `{ api_key, batch: [events], sent_at }`, gzip if the config response allows it. The server sees the IP. |

The config response is cached on the device. With our options it cannot turn anything on:
`disableRemoteFeatureFlags: true` (no `/flags` request even if the config says `hasFeatureFlags`),
`disableSurveys: true`, `enableSessionReplay: false` (and no replay plugin installed), error
tracking autocapture `false` (the remote value is only a kill switch).

Not requested: `/flags`, surveys, session replay (`$snapshot`), `/i/v0/e` single events, logs.

#### Per event (every property the SDK adds, plus ours)

| Property | Value / example | Source |
|---|---|---|
| `event` | name from the closed catalog (20 names, `docs/ANALYTICS.md` §3) | app |
| our properties | only enums/booleans from `src/lib/analytics/schema.ts` (`envelope_count_bucket`, `source`, `step`, `has_note`, `screen`, `setting`, `value`, `code`, `feature`) | app |
| `app`, `environment`, `app_version`, `build_number` | `kuvert`, `production`, `1.0.1`, `7` | app (`register`) |
| `distinct_id` | random anonymous id (UUIDv7) created by the SDK on the device; new one after `reset()` on withdrawal | SDK |
| `uuid`, `timestamp` | per event | SDK |
| `$session_id` | random, new on every cold launch (`enablePersistSessionIdAcrossRestart` not set) and after 30 min without events | SDK |
| `$lib`, `$lib_version` | `posthog-react-native`, `4.87.0` | SDK |
| `$app_name`, `$app_namespace`, `$app_version`, `$app_build` | `Kuvert`, `com.korenapps.kuvert`, `1.0.1`, build | SDK via expo-application |
| `$device_type` | `Mobile` | SDK |
| `$device_manufacturer`, `$device_name` | `Apple`, model name (e.g. "iPhone 16"), **not** the user-given device name | SDK via expo-device (`modelName`) |
| `$os_name`, `$os_version` | `iOS`, e.g. `26.1` | SDK via expo-device |
| `$is_emulator` | `false` on a phone | SDK via expo-device |
| `$locale` | first preferred locale, e.g. `en-US` | SDK via expo-localization |
| `$timezone` | device time zone, e.g. `Europe/Berlin` | SDK via expo-localization |
| `$screen_width`, `$screen_height` | app window size in points | SDK (`Dimensions.get('window')`) |
| `$process_person_profile` | `false` (`personProfiles: 'never'`) | SDK |
| `$is_identified` | `false` (no `identify()`) | SDK |
| `$geoip_disable` | `true` (`disableGeoip: true`) | SDK |
| `$recording_status` | `disabled` | SDK (replay debug key, stamped on every event) |
| `$sdk_debug_pending_queue_size` | number of events waiting in the local queue | SDK (replay debug key, every event) |

Not added with our setup (checked in code): `$app_language` (we never call `setAppLanguage`),
`$active_feature_flags` / `$feature/*` (no flags), `$device_id` (only sent on `/flags`, which is
off), `$set` / `$set_once` person properties (`setDefaultPersonProperties: false`, profiles
`never`), the optional replay debug keys (`$sdk_debug_session_start`, capture mode, trigger
status: removed from non-`$` events; all our events are non-`$`), `$screen` events (we send
`screen_viewed` through `capture`).

Network level: the IP address of every request. GeoIP enrichment is off per event
(`$geoip_disable`). Whether PostHog stores the IP as `$ip` depends on the project setting
"Discard client IP data" (owner setting: verified ON by the owner in the PostHog project, EU 355236, 2026-11-24; retention 1 year).

Not sent to PostHog: amounts (exact or bucketed), envelope names, payees/merchants, notes,
transaction dates, any text the user typed, currency, the founder marker
(`founder`, `install_version`, `install_date`), email, user id, IDFA. No `identify()`, no session
replay, no autocapture, no app lifecycle events, no feature flag or survey requests, no exception
autocapture.

### 2. Firebase Crashlytics (Google)

| Data | Source |
|---|---|
| Crash reports: stack traces, thread state, crash time | Crashlytics SDK |
| Device and OS: model, OS version, orientation, free RAM/disk, jailbreak flag, app version/build | Crashlytics SDK |
| Firebase Installation ID (random per install) and a Crashlytics install UUID | Firebase SDK |
| Non-fatal errors: error name + typed code only (messages stripped, `toReportableError`) | app |
| Custom keys: `app_variant`, `envelope_count_bucket`, `locale` | app |
| Breadcrumb logs: screen names, navigation redirects, data-operation names (no user data) | app |
| Firebase Sessions session-start events (installation ID, session id, device/OS/app version) | Firebase Sessions SDK, only while Crashlytics collection is on; field list from the SDK docs, **[unverified]** on the wire |
| IP address of the HTTP request | network (Google) |

Not sent to Crashlytics: amounts, envelope names, payees, notes, user id, email.

## Tracking and linking (facts)

- No advertising identifier (no AdSupport), no ATT prompt, no data shared with data brokers, no
  ads SDK, no third-party data combined with ours.
- No account: data is not linked to a name, email or user id by the app. The PostHog anonymous
  id and the Firebase Installation ID are per-install random identifiers.

## Privacy manifest (1.0.1)

Source: `app.config.ts` → `ios.privacyManifests`; generated file checked:
`ios/KuvertDev/PrivacyInfo.xcprivacy` (development variant prebuild, same config).

### App manifest, as declared today

| Data type | Linked | Tracking | Purposes |
|---|---|---|---|
| Coarse Location | false | false | Analytics |
| Device ID | false | false | Analytics |
| Product Interaction | false | false | Analytics |
| Crash Data | false | false | App Functionality, Analytics |
| Other Diagnostic Data | false | false | App Functionality, Analytics |

- `NSPrivacyTracking: false`, `NSPrivacyTrackingDomains: []` (no tracking domains).
- Required-reason APIs in the generated app manifest: UserDefaults `CA92.1`, File timestamp
  `C617.1`, System boot time `35F9.1`.

### SDK manifests actually linked

Linked Firebase products (Pods project): `FirebaseCore`, `FirebaseInstallations`,
`FirebaseCrashlytics` (+ its SPM dependencies FirebaseSessions, GoogleDataTransport,
GoogleUtilities, nanopb, Promises). `GoogleAppMeasurement` is resolved by SPM but **not linked**
(no product depends on it). No RevenueCat in 1.0.x (removed in `7b62f44`). `posthog-react-native`
is JS only (no native pod, no manifest).

| SDK manifest | Declared data types | Tracking domains |
|---|---|---|
| FirebaseCrashlytics | Crash Data, Other Diagnostic Data (App Functionality, not linked, no tracking) | none |
| FirebaseInstallations | Other Diagnostic Data (Analytics, not linked, no tracking) | none |
| FirebaseCore | none | none |
| FirebaseSessions | no manifest in this checkout **[unverified]** whether one ships in the built bundle | — |

### Coarse Location: is anything collecting location?

No, in 1.0.1:
- No CoreLocation / Location Services anywhere: no permission string in `app.config.ts`, no
  `CLLocation` / `CoreLocation` in the linked Firebase sources (only Crashlytics unit-test data) or
  in the PostHog JS.
- PostHog: GeoIP enrichment off on every event (`$geoip_disable: true`, verified in
  `@posthog/core` `prepareMessage`).
- Firebase Analytics (the source of the 1.0.0 declaration: country/region from a masked IP) is
  removed and its pod is not linked.
- Crashlytics: no location in its own manifest.
- Close to location, but not location data: `$timezone` and `$locale` in every PostHog event
  reveal a region (e.g. `Europe/Berlin`, `en-DE`). Apple defines Coarse Location as location
  with lower resolution than 3 decimal places of latitude/longitude; a time zone is not derived
  from location services. Judgment call, see the table below.

### Proposed manifest changes (not applied)

In `app.config.ts`, replace the `privacyManifests` block with:

```ts
      // Mirrors docs/APP_PRIVACY_1.0.1.md (App Store Connect label): never linked, no tracking.
      privacyManifests: {
        NSPrivacyCollectedDataTypes: [
          collectedData('NSPrivacyCollectedDataTypeDeviceID', [ANALYTICS, APP_FUNCTIONALITY]),
          collectedData('NSPrivacyCollectedDataTypeProductInteraction', [ANALYTICS]),
          collectedData('NSPrivacyCollectedDataTypeCrashData', [APP_FUNCTIONALITY, ANALYTICS]),
          collectedData('NSPrivacyCollectedDataTypeOtherDiagnosticData', [
            APP_FUNCTIONALITY,
            ANALYTICS,
          ]),
        ],
      },
```

1. Remove `NSPrivacyCollectedDataTypeCoarseLocation` (no source left in 1.0.1, see above).
2. Device ID: add App Functionality (the Firebase Installation ID is used by Crashlytics to group
   crashes per install, not only for analytics).
3. Update the comment: it points at `store/app-privacy.md` (1.0.0 label).
4. Needs a native rebuild (`expo prebuild` / EAS build) to reach the binary.

Keep the manifest and the App Store Connect label in step: if you keep Coarse Location in App
Store Connect (option B below), keep it in the manifest too.

## App Store Connect App Privacy answers

Basis: anonymous, no user id, no account, no ATT, no ads. Data collected only after opt-in must
still be declared (Apple's "optional disclosure" exemption needs every collection to be
user-initiated each time; a one-time consent does not qualify).

The App Privacy label belongs to the app, not to a version: it changes when you publish the new
answers, and it then also describes the app for users still on 1.0.0. Recommended moment: when
1.0.1 is submitted.

### 1.0.0 (live now: Firebase Analytics + Crashlytics, collection ON by default)

| Data type | Collected | Linked to user | Tracking | Purpose | Collected by |
|---|---|---|---|---|---|
| Coarse Location | Yes | No | No | Analytics | Firebase Analytics (country/region from masked IP) |
| Device ID | Yes | No | No | Analytics | Firebase app instance ID, Installation ID |
| Product Interaction | Yes | No | No | Analytics | Firebase Analytics (screens, `button_tap`, onboarding, actions with amount buckets, currency code) |
| Crash Data | Yes | No | No | App Functionality, Analytics | Crashlytics |
| Other Diagnostic Data | Yes | No | No | App Functionality, Analytics | Crashlytics |
| everything else | No | — | — | — | — |

### 1.0.1 (PostHog EU + Crashlytics; no usage events or crash reports before "Allow")

**Approved decision (owner): Device ID = Yes, Coarse Location = No for 1.0.1.**

| Data type | Collected | Linked to user | Tracking | Purpose | Collected by |
|---|---|---|---|---|---|
| Product Interaction | Yes | No | No | Analytics | PostHog (catalog events, `screen_viewed`) |
| Crash Data | Yes | No | No | App Functionality, Analytics | Crashlytics |
| Other Diagnostic Data | Yes | No | No | App Functionality, Analytics | Crashlytics (non-fatal codes, breadcrumbs, keys, device/OS); PostHog device/OS/screen properties |
| Device ID | Yes | No | No | Analytics, App Functionality | PostHog anonymous id, Firebase Installation ID — judgment call 1 |
| Coarse Location | **No** (recommended) | — | — | — | judgment call 2 |
| Precise Location, Contact Info, Financial Info, User Content, Purchases, Identifiers → User ID, Usage Data → Advertising / Other Usage Data, Diagnostics → Performance Data, Health, Contacts, Browsing/Search History, Sensitive Info, Other Data | No | — | — | — | — |

Difference 1.0.0 → 1.0.1: Coarse Location removed; Device ID gains App Functionality; Product
Interaction now comes from PostHog (no amount buckets, no currency, no `button_tap`); everything
only after opt-in.

### Judgment calls

1. **Device ID — Yes (recommended) or No.** The ids are random per install, not the IDFA or IDFV.
   Apple lists "Device ID" as "such as the device's advertising identifier, or other device-level
   ID" (Firebase's published App Store guidance for Crashlytics was not re-checked here). *No*: risk that review
   or a later audit finds an undisclosed identifier (label inaccurate = guideline 5.1.2 issue).
   *Yes*: no review risk; the label shows one more line.
2. **Coarse Location — No (recommended) or Yes.** *No*: matches the code (no location services,
   GeoIP off, Firebase Analytics gone); risk is small and comes from `$timezone`/`$locale` and from
   the IP, which PostHog discards ("Discard client IP data" verified ON). *Yes*: zero disclosure risk, but it tells users "location" although the app
   collects none, and it must stay in the manifest. A third option removes the residual risk in
   code: drop `$timezone` (and `$locale`) via `customAppProperties` (needs a code change and an
   owner decision; not done).
3. **Linked to user — No.** No account, no user id, no `identify()`; the per-install ids are not
   tied to an identity by the app or by us. Apple counts data as linked when it is tied to identity
   "via their account, device, or other details"; the device-level random id is the only edge. Risk
   of *No* is low given no account exists; *Yes* would be inaccurate and scarier.
4. **Crash Data purpose — App Functionality + Analytics (unchanged) or App Functionality only.**
   Crashlytics' own manifest says App Functionality only. Keeping Analytics too is an
   over-declaration with no review risk and avoids a label change.
