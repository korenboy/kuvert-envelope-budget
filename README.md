# Kuvert: Envelope Budget

Kuvert is an iOS envelope-budgeting app ("cash stuffing") for people who don't want to connect
their bank. Money comes in, you stuff it into envelopes, spending comes out of envelopes, and
leftovers roll over to next month. Everything is stored on the device (SQLite), works offline and
needs no account. Kuvert Pro is a one-time in-app purchase (RevenueCat). Anonymous usage and
crash data go to Firebase Analytics + Crashlytics and can be turned off in Settings.

Built with Expo SDK 58 (React Native, Expo Router, TypeScript strict, NativeWind).

| Document | What it is |
|---|---|
| [`CLAUDE.md`](CLAUDE.md) | Coding rules for this repo |
| [`docs/SPEC.md`](docs/SPEC.md) | Product & technical spec (source of truth) |
| [`docs/ANALYTICS.md`](docs/ANALYTICS.md) | Events, privacy rules, funnels |
| [`store/metadata-en-US.md`](store/metadata-en-US.md) | App Store listing and screenshot plan |
| [`PROGRESS.md`](PROGRESS.md) | Task status and open owner questions |

## Prerequisites

- macOS with **Xcode 26** (install from the App Store, open it once, accept the license, and
  install an iOS Simulator runtime under Xcode → Settings → Components).
- **Node.js 24** (`node --version`).
- **CocoaPods** (`brew install cocoapods` or `sudo gem install cocoapods`).
- For releases only: a paid Apple Developer Program membership and an Expo account.

## Setup

```bash
npm install
```

Optional local configuration (never commit it, `.env` is git-ignored):

```bash
# .env
EXPO_PUBLIC_REVENUECAT_IOS_KEY=appl_xxxxxxxxxxxxxxxxxxxx   # without it, purchases are mocked
```

## Run in the iOS Simulator

```bash
npm run ios:sim        # = APP_VARIANT=development npx expo run:ios
```

The first run generates `ios/` (never edit it, it is regenerated from `app.config.ts`), installs
pods and builds the development client. Later runs only start Metro when native code is unchanged.
Stop Metro with `Ctrl+C` when you are done.

The **development variant** (`APP_VARIANT=development`) has its own bundle id
`com.korenapps.kuvert.dev`, the name "Kuvert Dev", the `kuvert-dev://` scheme and **mock
purchases** (no StoreKit). It can be installed next to the App Store version. The `/dev` route
(gallery of the design system and dev controls) only exists in `__DEV__` builds.

## Run on your own iPhone (free Personal Team)

No paid Apple Developer account is needed for this.

1. Connect the iPhone with a cable, unlock it and tap **Trust This Computer**.
   On the iPhone, turn on **Settings → Privacy & Security → Developer Mode** (restart required).
2. In Xcode → Settings → Accounts, add your Apple Account. This creates a free **Personal Team**.
3. Run:
   ```bash
   npm run ios:device   # = APP_VARIANT=development npx expo run:ios --device
   ```
   Pick your iPhone from the list.
4. If signing fails, open `ios/KuvertDev.xcworkspace` (the name may differ: the `.xcworkspace` in
   `ios/`) in Xcode → select the app target → **Signing & Capabilities** → check
   *Automatically manage signing* and choose your **Personal Team**. Then run step 3 again.
   The development variant already removes entitlements a Personal Team cannot sign
   (push, iCloud, App Groups, in-app payments, …).
5. The first launch is blocked until you trust the developer: on the iPhone go to
   **Settings → General → VPN & Device Management → Developer App → your Apple Account → Trust**.

Notes:
- Apps signed by a Personal Team **expire after 7 days**. Re-run `npm run ios:device` to refresh.
  Your budget data survives the reinstall.
- Purchases are mocked in this build (StoreKit needs a paid account): the paywall unlocks Pro locally.
- Metro must be reachable: keep the iPhone on the same Wi-Fi as the Mac (or connected by cable).

## Quality gates

Run all of these before marking work as done:

```bash
npx tsc --noEmit       # TypeScript strict
npx expo-doctor        # Expo dependency/config health
npm test               # node --test: src/**/*.test.ts and scripts/**/*.test.ts
```

`npm test` includes pure unit tests (engine, money, time, analytics schema, buckets, brand) and
repository checks in `src/__checks__/`:

| Check | What it enforces |
|---|---|
| `theme-drift.test.ts` | `tailwind.config.js` mirrors `src/constants/theme.ts` (colors, radius, spacing) both ways; WCAG AA for text colors |
| `i18n-keys.test.ts` | Every translation key used in code exists in `src/lib/i18n/locales/en/*.json`, and every JSON key is used |
| `analytics-id.test.ts` | `analyticsId` literals are snake_case ≤ 40 chars; no hex colors in screens/feature components; logical properties only (no `ml-/mr-/pl-/pr-/left-/right-`) |
| `no-firebase-in-ui.test.ts` | `@react-native-firebase` only in `src/lib/analytics`, `react-native-purchases` only in `src/lib/purchases`, `expo-sqlite` only in `src/lib/data/sqlite` |
| `config.test.ts` | Bundle ids, portrait/iPhone-only, export compliance, Face ID text, Firebase plugins guarded by the plist, dynamic frameworks, EAS remote versioning |
| `site.test.ts` | `site/` pages are self-contained (no scripts or external requests) and use `SUPPORT_EMAIL` |

**Dynamic i18n keys.** The i18n check finds keys in `t('…')`, `t('ns:…')`, `i18nKey="…"`, plural
forms (`x` covers `x_one`/`x_other`) and any string literal that is a full `ns:key.path`. All
`errors:*` keys count as used (looked up by error code). When you build a key at runtime, add a
marker comment next to it:

```ts
// i18n-dynamic: onboarding:templates.*
const label = t(`templates.${template.id}`);
```

`prefix.*` marks every key under the prefix as used; several markers can be comma-separated.

## Project structure

```
src/app/              Expo Router routes (tabs: Envelopes, Transactions, Settings; sheets; /paywall; /dev)
src/components/ui/    design system (Screen, AppText, Button, Card, ListRow, Sheet, …)
src/components/<feature>/  envelopes, transactions, assign, onboarding, paywall, settings, brand
src/hooks/            the only way screens read and write data
src/lib/budget/       pure envelope engine (+ tests)
src/lib/money/        parseMoneyInput / formatMoney (+ tests)
src/lib/time/         local dates, months, injected clock (+ tests)
src/lib/data/         repositories: SQLite + in-memory
src/lib/analytics/    typed track(), Firebase / console / memory adapters
src/lib/purchases/    RevenueCat + mock adapters
src/lib/entitlements/ hasFeature (free vs Pro)
src/lib/i18n/         i18next, locales/en/<namespace>.json
src/lib/brand/        logo geometry (SVG strings) shared by the icon script and <BrandMark>
src/constants/        theme tokens, templates, app constants (support email, URLs)
src/__checks__/       repository checks (see Quality gates)
scripts/              generate-brand-assets.ts
assets/               generated icons and splash (assets/images), logo SVGs (assets/brand)
site/                 privacy policy + support pages (Firebase Hosting)
firebase/             GoogleService-Info.plist goes here (not committed until you add it)
```

### App icon and splash

The logo (a paper envelope sealed with a kraft leaf, on deep green) is defined once in
`src/lib/brand/svg.ts` using the `brand` colors from `src/constants/theme.ts`. Regenerate every
image after changing either:

```bash
npm run brand:assets
```

This writes `assets/images/icon.png` (1024×1024, no alpha channel, as the App Store requires),
`splash-icon.png`, `favicon.png`, the Android adaptive icon layers, `assets/brand/*.svg` and
`site/kuvert-mark.svg`. In the app, use `<BrandMark size={…} />` from `@/components/brand`.

## Firebase setup (Analytics + Crashlytics)

The app builds and runs without Firebase (analytics then logs to the console in development and
does nothing in release). To turn it on:

1. Go to <https://console.firebase.google.com> → **Add project** (e.g. "Kuvert"). Enable Google
   Analytics for the project when asked.
2. In the project, **Add app → iOS**. Bundle ID: `com.korenapps.kuvert`. App nickname: Kuvert.
   Skip the "add SDK" steps (React Native Firebase does that).
   Optionally add a second iOS app with `com.korenapps.kuvert.dev` for the development variant
   (its plist would need to be swapped in for dev builds; most people use one plist and filter
   by `analytics_build` = `dev` in reports).
3. Download **`GoogleService-Info.plist`** and put it at `firebase/GoogleService-Info.plist`.
4. Rebuild the native app (`npm run ios:sim` or `npm run ios:device`). `app.config.ts` detects the
   file and enables the `@react-native-firebase/app`, `analytics` and `crashlytics` plugins
   automatically. Ad identifiers are disabled (`withoutAdIdSupport`, `firebase.json`).
5. **Crashlytics**: in the console open **Crashlytics → Enable**. The first crash report appears
   after the app restarts following a crash in a release build.
6. In **Analytics → Admin → Data retention** choose the retention you want (the privacy policy
   promises at most 14 months).

### Debugging events with DebugView

Events are batched for up to an hour in normal builds. To see them live:

1. Generate the native project once (`npm run ios:sim`), then open the `.xcworkspace` in `ios/`
   in Xcode.
2. **Product → Scheme → Edit Scheme… → Run → Arguments → Arguments Passed On Launch**, add
   `-FIRDebugEnabled`.
3. Run the app from Xcode (or `npm run ios:sim`; the scheme setting stays until `ios/` is
   regenerated with `--clean`).
4. Open Firebase console → **Analytics → DebugView** and select your device.

To turn debug mode off again, replace the argument with `-FIRDebugDisabled` and run once.

### Funnels

Build the funnels from [`docs/ANALYTICS.md` §6](docs/ANALYTICS.md) in **Analytics → Explore →
Funnel exploration**: Activation (onboarding steps), Monetization (`paywall_view` →
`purchase_start` → `purchase_success` by `source`), Limit → upgrade (by `feature`), Core habit and
Friction. Register the custom dimensions you want to break down by (e.g. `source`, `step`,
`feature`, `button_id`, `screen_name`, `code`) under **Admin → Custom definitions**. Follow the
weekly checklist in `docs/ANALYTICS.md` §7.

## RevenueCat setup (Kuvert Pro)

Without a key (and always in the development variant) the app uses a **mock** purchases adapter.

1. **App Store Connect** (needs the paid developer account): create the app record
   (bundle `com.korenapps.kuvert`), then **Monetization → In-App Purchases → +**:
   - Type **Non-Consumable**, Reference name "Kuvert Pro", Product ID **`kuvert_pro_lifetime`**.
   - Price **$14.99** (launch price; raise to $19.99 with v1.1 in App Store Connect).
   - Display name "Kuvert Pro", a description, and a review screenshot of the paywall.
   - Accept the **Paid Applications** agreement and fill in tax/banking, or products won't load.
2. **RevenueCat** (<https://app.revenuecat.com>): create a project "Kuvert" and add an **App Store**
   app with bundle id `com.korenapps.kuvert`.
   - Connect App Store Connect: upload an **In-App Purchase Key** (App Store Connect → Users and
     Access → Integrations → In-App Purchase) and/or an **App Store Connect API key**, plus the
     **App-Specific Shared Secret** (App Store Connect → your app → App Information) as RevenueCat
     asks. Follow the RevenueCat dashboard prompts; they change from time to time.
   - **Products**: import/add `kuvert_pro_lifetime`.
   - **Entitlements**: create **`pro`** and attach `kuvert_pro_lifetime`.
   - **Offerings**: create **`default`** (mark it current) with a **Lifetime** package containing
     `kuvert_pro_lifetime`.
3. Copy the **public iOS API key** (`appl_…`, Project settings → API keys).
4. Make it available to builds:
   - EAS (cloud builds):
     ```bash
     npx eas-cli@latest env:set --name EXPO_PUBLIC_REVENUECAT_IOS_KEY --value appl_xxx \
       --environment production --environment preview --visibility plaintext
     ```
     (`EXPO_PUBLIC_*` values are bundled into the app, so they are public by nature; don't use
     `secret` visibility for them. Check <https://docs.expo.dev/eas/environment-variables/> if the
     CLI syntax has changed.)
   - Local builds: put it in `.env` (see Setup). `npx eas-cli@latest env:pull --environment production`
     writes the EAS values to `.env.local`.
5. Test with a **Sandbox** tester (App Store Connect → Users and Access → Sandbox) on a production
   build installed via TestFlight.
6. Enroll in the **App Store Small Business Program** (15% commission):
   <https://developer.apple.com/app-store/small-business-program/>.

## Release

Version `1.0.0` is set in `app.config.ts`. Build numbers are managed by EAS
(`appVersionSource: remote`, `autoIncrement` on the production profile), so never bump them by hand.

1. Apple Developer Program membership active (paid).
2. Expo account, then:
   ```bash
   npx eas-cli@latest login
   npx eas-cli@latest init        # links the project, writes extra.eas.projectId
   ```
   `app.config.ts` spreads the incoming `...config`, so the project id written by `eas init` is
   kept. If `eas init` cannot edit a dynamic config, it prints the id: add it under `extra.eas.projectId`.
3. Firebase plist in `firebase/`, RevenueCat key set as an EAS environment variable (above).
4. Build and submit:
   ```bash
   npx eas-cli@latest build -p ios --profile production
   npx eas-cli@latest submit -p ios --latest
   ```
   EAS creates the distribution certificate and provisioning profile on the first build (let it
   log in to your Apple account). The build is uploaded to App Store Connect / TestFlight.
5. Install from **TestFlight**, test a sandbox purchase and restore, then submit for review.

### Privacy & support pages (Firebase Hosting)

`site/` contains `index.html`, `privacy.html` and `support.html` (no scripts, no trackers, no
external requests) and its own hosting config `site/firebase.json`. (The root `firebase.json`
is React Native Firebase configuration, not hosting.)

```bash
cd site
npx firebase-tools@latest login
npx firebase-tools@latest deploy --only hosting --project <your-firebase-project-id>
```

The pages are then at `https://<project-id>.web.app/privacy.html` and `/support.html`.
Update `PRIVACY_POLICY_URL` and `SUPPORT_URL` in `src/constants/app.ts` to match, and use the same
URLs in App Store Connect. `SUPPORT_EMAIL` in `src/constants/app.ts` is a **placeholder**
(`support@kuvert.app`): when you change it, update the address in `site/*.html` too (the
`site.test.ts` check fails until both match).

### App Store Connect checklist

- [ ] App record: name **Kuvert: Envelope Budget**, bundle `com.korenapps.kuvert`, SKU, primary
      language English (U.S.).
- [ ] Listing texts from [`store/metadata-en-US.md`](store/metadata-en-US.md): subtitle, keywords,
      promotional text, description; es-MX localization with the extra English keywords.
- [ ] Screenshots: 6.9" iPhone, the 6 shots listed in `store/metadata-en-US.md`.
- [ ] Categories: **Finance** (primary), **Productivity** (secondary). Age rating **4+**.
- [ ] Privacy Policy URL and Support URL (Firebase Hosting, above).
- [ ] **App Privacy** (nutrition label):
  - *Usage Data → Product Interaction* (Firebase Analytics): Analytics / App Functionality.
  - *Diagnostics → Crash Data*, *Performance Data* (and *Other Diagnostic Data*) (Crashlytics): App Functionality / Analytics.
  - *Purchases → Purchase History* (RevenueCat): App Functionality.
  - For every type: **not linked to the user's identity**, **not used for tracking**.
  - Review Google's and RevenueCat's current disclosure guidance (Firebase:
    <https://firebase.google.com/docs/ios/app-store-data-collection>); if you follow guidance to
    also declare *Identifiers → Device ID* (Firebase app instance id / RevenueCat anonymous id)
    or *Coarse Location* (IP-derived country), declare them as not linked and not tracking.
  - Budget data is **not collected** (it never leaves the device).
- [ ] In-app purchase `kuvert_pro_lifetime` submitted with the first app version.
- [ ] Export compliance: answered by `ITSAppUsesNonExemptEncryption = false`.
- [ ] Review notes: "No account needed. Pro: one-time purchase `kuvert_pro_lifetime`. All data is local."
- [ ] Small Business Program enrollment.

## Owner inputs still needed (SPEC §10)

- [ ] Real **support email** → `SUPPORT_EMAIL` in `src/constants/app.ts` and `site/*.html`.
- [ ] **Firebase project** + `firebase/GoogleService-Info.plist` (bundle `com.korenapps.kuvert`).
- [ ] **Hosting URL** of `site/` → `PRIVACY_POLICY_URL` / `SUPPORT_URL`.
- [ ] **RevenueCat** iOS API key (`EXPO_PUBLIC_REVENUECAT_IOS_KEY`) and product
      `kuvert_pro_lifetime` in App Store Connect (after 2026-11-10).
- [ ] **Apple Developer account** (2026-11-10) for `eas build` / `eas submit`.
