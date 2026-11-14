# Kuvert — App Privacy answers (App Store Connect → App Privacy)

Prepared 2026-11-10 for v1.0; updated 2026-11-14 for the free release (owner decision 2026-11-12:
no Pro, no in-app purchase, RevenueCat SDK removed). Based on the SDKs actually in the build:

| SDK | Version | What it sends off the device |
|---|---|---|
| `@react-native-firebase/analytics` (Google Analytics for Firebase) | 27.1 | Usage events (screens, button taps, onboarding, `feature_used` with a fixed feature name), bucketed amounts only, app instance ID, device/OS/app info, coarse location derived from a masked IP. Built **without AdSupport / IDFA** (`withoutAdIdSupport: true`), ad storage / ad personalization off (`firebase.json`), no `setUserId`. |
| `@react-native-firebase/crashlytics` | 27.1 | Crash stack traces, non-fatal errors with a typed code, breadcrumbs (screen names, operation names), custom keys (`app_variant`, `envelope_count_bucket`, `locale`), device/OS info, Crashlytics installation ID. |
| Expo modules (SQLite, local-authentication, file-system, sharing, store-review, …) | SDK 58 | Nothing. Budget data, Face ID results and CSV files stay on the device. |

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

## 2. Data types to select

Select exactly these five. Leave every other type unchecked (Purchases, Contact Info, Health & Fitness,
Financial Info, Location → Precise, Sensitive Info, Contacts, User Content, Browsing History,
Search History, Identifiers → User ID, Usage Data → Advertising Data / Other Usage Data,
Diagnostics → Performance Data, Other Data).

| Category → Type | Collected by |
|---|---|
| Location → **Coarse Location** | Firebase Analytics (country/region from masked IP; no Location Services) |
| Identifiers → **Device ID** | Firebase app instance ID, Crashlytics installation ID |
| Usage Data → **Product Interaction** | Firebase Analytics (screens, taps, onboarding, `feature_used`) |
| Diagnostics → **Crash Data** | Crashlytics |
| Diagnostics → **Other Diagnostic Data** | Crashlytics (non-fatal error codes, breadcrumbs, custom keys) |

Why not "Financial Info": budget amounts, balances, payees and notes never leave the device; analytics
only receives amount *buckets* (e.g. "50–200"), which are not the user's financial information.
Why not "Performance Data": the app does not include Firebase Performance Monitoring or MetricKit
upload.
Why not "Purchases": v1.0 has no in-app purchase and no purchase SDK; no purchase events are logged.

## 3. Answers per data type

Apple asks three questions for each type. The answers are the same pattern for all five:

| Data type | Purposes (select) | Linked to the user's identity? | Used for tracking? |
|---|---|---|---|
| Coarse Location | **Analytics** | **No** | **No** |
| Device ID | **Analytics** | **No** | **No** |
| Product Interaction | **Analytics** | **No** | **No** |
| Crash Data | **App Functionality**, **Analytics** | **No** | **No** |
| Other Diagnostic Data | **App Functionality**, **Analytics** | **No** | **No** |

Do **not** select: Third-Party Advertising, Developer's Advertising or Marketing, Product
Personalization, Other Purposes.

"Not linked": there is no account, no email and no `setUserId`, so none of this data can be tied
to a person.
"No tracking": no IDFA (AdSupport not linked), no ad networks, no data broker sharing, Google
Signals and Ads linking off; no ATT prompt is needed.

## 4. Resulting label (what users will see)

- **Data Not Linked to You:** Location (coarse), Identifiers, Usage Data, Diagnostics.
- **Data Used to Track You:** none.
- **Data Linked to You:** none.

## 5. Keep in sync

- `site/privacy.html` (Privacy Policy URL) describes exactly this: budget data on device,
  Firebase Analytics + Crashlytics anonymous, no purchases, opt-out in Settings. The updated page
  (effective 2026-11-14) must be redeployed (`firebase deploy --only hosting`) before submitting.
- If the label was already filled in App Store Connect with six types, **uncheck Purchases →
  Purchase History**.
- If Firebase is not configured in a build (no `firebase/GoogleService-Info.plist`), the app sends
  no analytics/crash data, but the label above is still correct for the shipped production build,
  which includes Firebase.
