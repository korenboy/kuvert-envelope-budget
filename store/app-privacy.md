# Kuvert — App Privacy answers (App Store Connect → App Privacy)

Prepared 2026-11-10 for v1.0. Based on the SDKs actually in the build:

| SDK | Version | What it sends off the device |
|---|---|---|
| `@react-native-firebase/analytics` (Google Analytics for Firebase) | 27.1 | Usage events (screens, button taps, onboarding, paywall, purchase results), bucketed amounts only, app instance ID, device/OS/app info, coarse location derived from a masked IP. Built **without AdSupport / IDFA** (`withoutAdIdSupport: true`), ad storage / ad personalization off (`firebase.json`), no `setUserId`. |
| `@react-native-firebase/crashlytics` | 27.1 | Crash stack traces, non-fatal errors with a typed code, breadcrumbs (screen names, operation names), custom keys (`app_variant`, `is_pro`, `envelope_count_bucket`, `locale`), device/OS info, Crashlytics installation ID. |
| `react-native-purchases` (RevenueCat) | 10.16 | Anonymous RevenueCat app user ID (never a custom ID), purchase history / StoreKit receipt for `kuvert_pro_lifetime`, device/OS info, storefront country. |
| Expo modules (SQLite, local-authentication, file-system, sharing, store-review, …) | SDK 58 | Nothing. Budget data, Face ID results and CSV files stay on the device. |

There is no server of our own, no account, no ad SDK, no ATT prompt. Users can switch off analytics
and crash reporting in Settings → "Share anonymous usage data" (default on).

Sources checked: Firebase "App Store data collection" (firebase.google.com/docs/ios/app-store-data-collection),
Google Analytics "Prepare for Apple's App Store data disclosure requirements"
(support.google.com/analytics/answer/10285841), RevenueCat "Apple App Privacy"
(revenuecat.com/docs/platform-resources/apple-platform-resources/apple-app-privacy).
Re-check them if an SDK is upgraded or a feature is added (e.g. a custom RevenueCat user ID,
Google Signals, AdSupport, Remote Config).

---

## 1. "Do you or your third-party partners collect data from this app?"

**Yes, we collect data from this app.**

## 2. Data types to select

Select exactly these six. Leave every other type unchecked (Contact Info, Health & Fitness,
Financial Info, Location → Precise, Sensitive Info, Contacts, User Content, Browsing History,
Search History, Identifiers → User ID, Usage Data → Advertising Data / Other Usage Data,
Diagnostics → Performance Data, Other Data).

| Category → Type | Collected by |
|---|---|
| Purchases → **Purchase History** | RevenueCat (receipt, entitlement), Firebase Analytics (`purchase_success` with price/currency, StoreKit IAP events) |
| Location → **Coarse Location** | Firebase Analytics (country/region from masked IP; no Location Services) |
| Identifiers → **Device ID** | Firebase app instance ID, Crashlytics installation ID, RevenueCat anonymous app user ID |
| Usage Data → **Product Interaction** | Firebase Analytics (screens, taps, onboarding, paywall events) |
| Diagnostics → **Crash Data** | Crashlytics |
| Diagnostics → **Other Diagnostic Data** | Crashlytics (non-fatal error codes, breadcrumbs, custom keys) |

Why not "Financial Info": budget amounts, balances, payees and notes never leave the device; analytics
only receives amount *buckets* (e.g. "50–200"), which are not the user's financial information.
Why not "Performance Data": the app does not include Firebase Performance Monitoring or MetricKit
upload.

## 3. Answers per data type

Apple asks three questions for each type. The answers are the same pattern for all six:

| Data type | Purposes (select) | Linked to the user's identity? | Used for tracking? |
|---|---|---|---|
| Purchase History | **App Functionality** (unlock/restore Pro), **Analytics** | **No** | **No** |
| Coarse Location | **Analytics** | **No** | **No** |
| Device ID | **Analytics**, **App Functionality** (RevenueCat restore) | **No** | **No** |
| Product Interaction | **Analytics** | **No** | **No** |
| Crash Data | **App Functionality**, **Analytics** | **No** | **No** |
| Other Diagnostic Data | **App Functionality**, **Analytics** | **No** | **No** |

Do **not** select: Third-Party Advertising, Developer's Advertising or Marketing, Product
Personalization, Other Purposes.

"Not linked": there is no account, no email, no `setUserId`, and the RevenueCat ID is the anonymous
one generated on the device, so none of this data can be tied to a person (RevenueCat's guidance:
anonymous app user IDs → "No").
"No tracking": no IDFA (AdSupport not linked), no ad networks, no data broker sharing, Google
Signals and Ads linking off; no ATT prompt is needed.

## 4. Resulting label (what users will see)

- **Data Not Linked to You:** Purchases, Location (coarse), Identifiers, Usage Data, Diagnostics.
- **Data Used to Track You:** none.
- **Data Linked to You:** none.

## 5. Keep in sync

- `site/privacy.html` (Privacy Policy URL) already describes exactly this: budget data on device,
  Firebase Analytics + Crashlytics anonymous, RevenueCat anonymous ID + purchase history, opt-out
  in Settings.
- If Firebase is not configured in a build (no `firebase/GoogleService-Info.plist`), the app sends
  no analytics/crash data, but the label above is still correct for the shipped production build,
  which includes Firebase.
