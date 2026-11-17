# PROGRESS — Kuvert v1.0
Last updated: 2026-11-15 by session 6

## Next action
OWNER (everything for v1.0 that can be done here is done): (1) run the tap-driven smoke flows by hand on the simulator or a device (list under Known issues; the lead has no UI automation): onboarding, assign, expense, 11th envelope, CSV export, Face ID toggle, analytics opt-out; (2) Firebase console switches under "Waiting on owner" (Crashlytics, retention, Google Signals + data sharing OFF); (3) App Store Connect: free app, no IAP, App Privacy = 5 types (store/app-privacy.md), screenshots 1–5, review notes; (4) `eas build -p ios --profile production` → TestFlight → `eas submit`. LEAD: nothing open on main. v1.1 work goes to `develop/v1.1` (see the v1.1 section).

## Tasks
| ID | Task | Owner | Status | Notes |
|----|------|-------|--------|-------|
| P0.1 | git init + create-expo-app (TS, Expo Router) | lead | done | SDK 58.0.23 (latest stable) |
| P0.2 | Install all v1.0 dependencies | lead | done | |
| P0.3 | app.config.ts, tsconfig, npm test, eas.json | lead | done | |
| P0.4 | CLAUDE.md + PROGRESS.md task list | lead | done | |
| P0.5 | Contracts (data types/repos, engine types, analytics events, entitlements, i18n, theme, hook stubs) | lead | done | |
| P0.6 | Quality gates + commit | lead | done | |
| P1.A | Engine & data | agent A | done | engine+tests, money, time, memory + SQLite backends (shared contract suite on node:sqlite) |
| P1.B | UI & screens | agent B | done | all screens; drag-reorder not built (up/down buttons) |
| P1.C | Monetization, analytics, security | agent C | done | adapters, RevenueCat+mock, paywall, Face ID, CSV; i18n keys forwarded to B |
| P1.D | Release & quality | agent D | done | brand assets, site, README, checks; config requests applied |
| P2 | Integration | lead | done | SQLite wired, gates green (291 tests, doctor 20/20) |
| P3a | Quick simulator smoke test (onboarding→assign→expense→paywall mock) | lead | done | superseded by P3b |
| P3b | FULL P3 review (reviewer subagent, all SPEC/ANALYTICS checks, Dynamic Type, VoiceOver, full simulator flow) | reviewer + lead | done | 13 review defects + 7 simulator defects fixed (see P3 log) |
| R2 | Firebase project, iOS app, plist, Hosting, URLs | lead | done | project `kuvert-app`; iOS apps `com.korenapps.kuvert` (1:606045653516:ios:b90b54b846940d1f6c7c29) + `.dev` (…:9a2d6462e587d83f6c7c29); plists committed; site/ live at https://kuvert-app.web.app; URLs updated. Verified 2026-11-10: dev variant builds with Firebase (137 pods), launches, events via Firebase adapter, onboarding + paywall OK, in-app Privacy Policy link opens the live page |
| R3 | App Store screenshots (6.9") + IAP review screenshot | lead | done | store/screenshots/1–6 (1320×2868, no alpha), raw captures in store/screenshots/raw, `scripts/compose-store-screenshots.ts`; store/iap-review-screenshot.png (superseded by F1: 6-paywall + IAP screenshot removed on main) |
| R4 | store/app-privacy.md + store/review-notes.md | lead | done | 6 data types, all not linked / no tracking (superseded by F1: 5 types, no Purchases; free-app review notes) |
| F1 | v1.0 FREE release (owner decision 2026-11-12): remove Pro/paywall/RevenueCat, founder marker, `feature_used`, docs/store | lead + reviewer | done | branch `develop/v1.1` + worktree `../kuvert-v1.1` created from 45e669d BEFORE the change (it keeps all Pro code). tsc + 293 tests green; expo-doctor 19/20 (pre-existing: SDK patch versions, see Next action). Reviewer (read-only subagent): 0 blockers, 7 hardening/doc findings, all fixed: marker not writable via set(); founder=1 alone counts as marked; dev reset keeps the marker; Transactions tab logs history_over_2_months; dead `peek` removed; SPEC §5/CLAUDE.md founder rule made consistent + owner confirmation requested; stale PROGRESS/PROMPT text marked superseded |
| F2 | Deps + audit (2026-11-14/15): SDK 58 patches, simulator smoke (partial), privacy audit, hosting deploy | lead | done (smoke partial) | 17 packages updated, expo-doctor 20/20, 293 tests. Privacy audit fixed 4 statements (see Decisions log) and `site/` was DEPLOYED to https://kuvert-app.web.app (privacy + support verified live). Smoke: cold start on the new packages OK, founder marker verified in the simulator DB; tap flows NOT run (no UI automation) |
| F3 | App privacy manifest aligned with store/app-privacy.md | lead | done | `ios.privacyManifests.NSPrivacyCollectedDataTypes` in app.config.ts: Coarse Location, Device ID, Product Interaction (Analytics); Crash Data, Other Diagnostic Data (App Functionality + Analytics); all linked=false, tracking=false. No required-reason API entries existed in app.config.ts to keep (SDK pods ship their own manifests). Verified with `expo config --type introspect` (config only; PrivacyInfo.xcprivacy is generated at prebuild/EAS build). tsc, doctor 20/20, 293 tests green |
| F4 | EAS project linked | lead | done | EAS project @kokoboy/kuvert created 2026-11-15; `extra.eas.projectId` added in app.config.ts (merged with existing extra keys, no `owner`) |
| F5 | EAS submit app id | lead | done | EAS submit needs ascAppId; `submit.production.ios.ascAppId` added to eas.json 2026-11-15 (no appleId/password/API key values) |
| F6 | PostHog replaces Firebase Analytics (owner decision 2026-11-17) — branch `posthog-analytics`, NOT on `main` (1.0 is in Apple review with Firebase Analytics); do not deploy `site/` or change App Privacy until this ships | lead | in review | PostHog adapter `src/lib/analytics/posthog.ts` + pure `posthog-props.ts` (whitelist, tests); Firebase adapter is Crashlytics-only; `@react-native-firebase/analytics` removed; key via `EXPO_PUBLIC_POSTHOG_KEY/HOST` (`.env`, `.env.example`); dev = console only unless `EXPO_PUBLIC_POSTHOG_IN_DEV=1`; `toReportableError` strips all messages; boundary uses `unknown`; privacy page/ANALYTICS.md/app-privacy updated (not deployed); audit fixes: onboarding skip no longer logs assign_cancel, inline assign errors reported, sheets `onboarding_add_own_sheet`/`envelope_picker_sheet`, `sheet_backdrop` tap, `transactions_filter`→`transaction_filter`. tsc + 298 tests green. Needs native rebuild |
| P4 | Release prep | lead | done | 1.0.0, remote build number + autoIncrement, encryption flag, icon RGB 1024 no alpha, gates green (tsc, 296 tests, doctor 20/20); app.config warns on production EAS builds without Firebase plist (RevenueCat warning removed in F1) |

## P3 log (2026-11-10)
Reviewer subagent (read-only): 0 blockers, 4 major, 9 minor — all fixed:
- Splash hidden from AppErrorBoundary (SQLite failure no longer freezes on the splash).
- Release build without RevenueCat key → `unavailable` adapter (no free mock purchase); paywall shows the retry state.
- Transactions tab: free plan shows current + 2 previous months, older months behind a Pro row (`requirePro('full_history')`).
- Currency change between different decimals (USD↔JPY) warns with a concrete example.
- ErrorState `error={null}` now reports; no "not found" flash after deleting an envelope/transaction.
- Saved move from the Assign sheet no longer logs assign_cancel.
- Settings → New envelope checks the free limit first; save disabled until the count is loaded.
- Face ID row VoiceOver label says "Pro" when locked.
- Archive with balance: new `envelopes.emptyAndArchive` (one SQL transaction, both backends, contract test).
- Onboarding finish: new `settings.completeOnboarding` (one SQL transaction; no duplicates after a crash).
- ANALYTICS.md documents `nothing_to_fill`.
Simulator flow (iPhone 17 Pro Max, dev variant): onboarding → assign (fill evenly) → expense → move money → next month (rollover) → history gate → mock purchase → restore → Face ID toggle → CSV export → lock after 60 s background → unlock. Fixed:
- Hermes has no Intl.DisplayNames / currency formatToParts: currency names now i18n (`common:currencyNames`), symbols from a table.
- Currency list: device default first (was not moved up).
- Month names/number formats in the device language (Hebrew on a he-IL device) → English + device region when the device language is not an app language.
- error_shown `screen_name` was always 'envelopes' (hook above ScreenNameProvider) → resolved from the route.
- Duplicate screen breadcrumb removed; TextField text start-aligned with an RTL keyboard.
- Moved: drag-to-reorder still up/down buttons (known gap).

## Decisions log
- 2026-11-17 OWNER (Koren): analytics backend is PostHog (EU), Firebase Analytics removed, Crashlytics stays. Event schema/names in `events.ts` unchanged; screens are sent as `screen_viewed {screen_name}`. Opt-out toggle reused (PostHog `optOut()`). No PostHogProvider (it exposes `usePostHog()`, which would allow direct calls). The key lives only in `.env` / EAS env vars.
- 2026-11-15 Privacy audit (release build vs site/privacy.html, support.html, store/app-privacy.md). Only networking SDKs: RNFB app/analytics/crashlytics (Firebase products Core, Installations, AnalyticsCore, Crashlytics; no AdSupport/IDFA, confirmed in pod install output); no RevenueCat/Purchases pod left; founder marker is in no event/property/crash key. Fixed: (1) privacy.html did not say analytics is ON BY DEFAULT from first launch; (2) it did not mention that the in-app Privacy Policy link loads a page from Firebase Hosting (Google may log IP) and Terms opens apple.com; (3) it did not say that emailing us shares the sender address + message; (4) support.html said usage data "never includes amounts" but bucketed amount ranges ARE sent (now "exact amounts"). app-privacy.md got an audit section and the console-switch caveat. Deployed 2026-11-15.
- 2026-11-14 OWNER CONFIRMED the founder rules (SPEC §5, now [DECIDED]): founder = first installed before 1.1.0; founders keep every feature that was free at install; the four `feature_used` values (`face_id_lock`, `csv_export`, `envelopes_over_10`, `history_over_2_months`) stay. Changing them needs the owner.
- 2026-11-12 OWNER (Koren): v1.0 ships FREE, every feature unlocked, no Pro, no paywall, no IAP, no dormant code, no remote flags. Pro (lifetime IAP), German and new features → v1.1 on `develop/v1.1` (worktree `../kuvert-v1.1`). Recorded in SPEC §2/§5 [DECIDED].
- 2026-11-14 Founder marker: settings `founder` + `install_version`, written once by `settings.markInstall(version)` (pure `installMarkerFor`, both backends, contract tests); founder = installed before `FIRST_PAID_VERSION` 1.1.0. Replaces `paywall_seen_onboarding`. v1.1: read it to grandfather founders.
- 2026-11-14 `feature_used {feature}`: `face_id_lock`, `csv_export`, `envelopes_over_10`, `history_over_2_months` (thresholds in analytics/buckets.ts). Removed paywall/purchase events, `is_pro`, `hit_free_limit`. App Privacy: 6 → 5 types (Purchases dropped). `react-native-purchases` uninstalled. `useMonthGate` → `useMonthNav`.
- 2026-11-14 Store: screenshot 6-paywall and store/iap-review-screenshot.png deleted on main (still on develop/v1.1); upload shots 1–5 (checked: no Pro UI). Optional new shot 6 (Settings, Face ID/CSV) needs a capture.
- 2026-11-10 One root `firebase.json` (Hosting `public: site` + RNFB `react-native` keys); removed `site/firebase.json`. RNFB's `ios_config.sh` took the first firebase.json within 2 levels (site/), so the built app had `firebase_json_raw = {}` (no ad/consent defaults, screen auto-reporting on). Verified the rebuilt app's Info.plist now carries the config; site.test.ts guards it.
- 2026-11-10 Two Firebase iOS apps (prod `com.korenapps.kuvert`, dev `com.korenapps.kuvert.dev`); `app.config.ts` picks `firebase/GoogleService-Info.dev.plist` for APP_VARIANT=development so simulator/dev events never reach production analytics. Plists committed (Firebase client config, not secrets; EAS needs them).
- 2026-11-10 Support email `korenapps.support@gmail.com` (owner) in `SUPPORT_EMAIL`, site/*.html, store metadata.
- 2026-11-04 Expo SDK 58.0.23 (latest stable on npm). RNFirebase 27.1, react-native-purchases 11.0, i18next 26.
- 2026-11-04 `expo-build-properties` ios `useFrameworks: "dynamic"` (not static as PROMPT said) — rnfirebase.io Expo guide + "iOS SPM Support": Firebase Apple SDK 13+ is SPM-only and fails with static linkage. Applied always, because RNFB is autolinked even without the plist.
- 2026-11-04 Firebase plugins + `ios.googleServicesFile` only when `firebase/GoogleService-Info.plist` exists; `extra.firebaseEnabled` tells the analytics module whether Firebase is configured (otherwise console adapter in __DEV__, no-op in release). Analytics plugin uses `withoutAdIdSupport: true` (no IDFA).
- 2026-11-04 i18n uses namespaces `locales/en/<ns>.json` (PROMPT P0.5) instead of a single `en.json` (SPEC §7); keys type-checked via i18next CustomTypeOptions.
- 2026-11-04 Booleans in analytics params are sent as 'true'/'false' strings (usable as dimensions in Firebase).
- 2026-11-04 Archive check uses the envelope's all-time available balance (all assignments − all expenses, any month), so money assigned to future months also blocks archiving.
- 2026-11-04 react-native-purchases pinned to 10.16.0 (not 11.0.0): v11 needs pod PurchasesHybridCommon 20.1.0, unpublished until after the CocoaPods trunk freeze (Nov 1–7); RevenueCat's 11.0.0 notes say Expo apps stay on 10.x. Revisit for v1.1 (CocoaPods trunk read-only from 2026-12-02 → RevenueCat SPM).
- 2026-11-04 `npm test` = `node --test "src/**/*.test.ts" "scripts/**/*.test.ts"` (Node 24 glob).
- 2026-11-04 Placeholder text color darkened to #66706B (4.6:1) for AA; full palette contrast notes in theme.ts.
- 2026-11-04 Privacy/support URLs default to `https://kuvert-app.web.app/…` (Firebase Hosting default domain guess) until the owner deploys.

## Waiting on owner
- PostHog (2026-11-17): (1) EAS environment variables `EXPO_PUBLIC_POSTHOG_KEY` / `EXPO_PUBLIC_POSTHOG_HOST` for the preview and production profiles; (2) PostHog project settings: discard client IP data ON, session replay OFF, autocapture OFF, consider a separate dev project; (3) native rebuild (Firebase Analytics pod removed) + short device smoke; (4) redeploy `site/` (privacy/support changed) and re-check App Privacy (store/app-privacy.md update note); (5) Firebase console: Analytics switches are no longer relevant, Crashlytics still needs enabling.
- Firebase console clicks (CLI cannot do these): (1) Project settings → Integrations → **Google Analytics**: confirm it is enabled (was turned on when Firebase was added), data sharing settings all **off**, Google Signals **off**; (2) **Crashlytics** → "Enable Crashlytics" for the iOS app (the dashboard activates after the first crash report from a build with the plist); (3) Analytics → Admin → Data retention → 14 months (matches site/privacy.html); (4) optional: DebugView for the dev build (`-FIRDebugEnabled`).
- Redeploy `site/` to Firebase Hosting (privacy/support pages now describe the free app). RevenueCat/IAP setup is v1.1 only.
- Apple Developer account for EAS build/submit; App Store Connect: listing from store/metadata-en-US.md, screenshots store/screenshots/, App Privacy from store/app-privacy.md, review notes from store/review-notes.md.

## v1.1 (branch `develop/v1.1`, worktree `../kuvert-v1.1`)
- **(a) Founder detection must also use StoreKit `AppTransaction.originalAppVersion`** (StoreKit 2 `AppTransaction.shared`, via RevenueCat's `originalApplicationVersion` or a small native call). The local marker (`founder` + `install_version` in SQLite) is lost when the app is deleted and reinstalled without a device backup; the App Store receipt's original app version survives reinstalls. Rule: `founder = localMarker.founder OR originalAppVersion < 1.1.0` (take the earlier of the two versions; never downgrade a founder). Needs a network/StoreKit call, so keep it behind the existing marker (offline first) and handle `unverified`/failure by falling back to the local marker. Do not weaken the founder rules decided by the owner on 2026-11-14 (SPEC §5).
- **(b) Merge plan for `develop/v1.1`:** merge `main` into `develop/v1.1` (not the other way round). Conflict rule: **keep Pro, RevenueCat and the paywall** (entitlements, ProGate/ProBadge, `/paywall`, `react-native-purchases`, purchase events/`is_pro`, free limits, IAP store files); **keep the founder marker and `feature_used` from `main`** (`markInstall`, `install-marker.ts`, `founder`/`install_version` settings keys, the four `feature_used` values). Expect conflicts in `src/app/_layout.tsx`, settings/home/transactions screens, `src/lib/analytics/events.ts` + `event-params.ts`, `src/lib/data/types.ts`, i18n JSONs, `package.json`/lockfile, docs and store files. After the merge: `paywallSeenOnboarding` stays removed (its row is ignored by `parseSettings`); gates for founders must read the founder flag; run tsc, expo-doctor, npm test.
- Also from F1: German locale, CSV import, recurring transactions and widgets stay v1.1 work; privacy label gets Purchases → Purchase History back; redo `store/app-privacy.md`, `site/privacy.html` (RevenueCat) and the review notes there.

## Known issues
- Smoke test not fully run on the lead's machine: no UI-automation tool, and `osascript` has no Accessibility permission, so taps are impossible. Verified instead: dev build compiles/installs/launches on the updated packages, Metro bundles 2280 modules, no redbox/errors in the log, analytics console adapter shows the expected events/properties (no `is_pro`, no paywall/purchase events), the SQLite file holds `founder=1`, `install_version=1.0.0`. NOT verified: assign, expense, 11th envelope (`feature_used envelopes_over_10`), CSV export, Face ID toggle, analytics opt-out toggle, onboarding. Unit/contract tests cover their logic only.
- Privacy manifest: the generated `PrivacyInfo.xcprivacy` (Expo default) has `NSPrivacyTracking=false` and EMPTY `NSPrivacyCollectedDataTypes` while the App Store label lists 5 types. The App Store Connect label is what users see, so this is not blocking; consider declaring the Firebase data types via `ios.privacyManifests` in `app.config.ts` (config change, deliberately not done in the audit: "do not change app features").
- Unused dependency `expo-device` (linked pod, no code uses it); `SUPPORT_URL` constant is unused in the app. Harmless.
- The dev variant Info.plist carries `NSLocalNetworkUsageDescription` for Expo Dev Launcher (added by the dev-client plugin); check it does not show in the production Info.plist after the first EAS build.
- Analytics is ON by default from first launch (disclosed in privacy.html). For EU/Germany (v1.1) an opt-in consent screen may be required: decide before launching in the EU storefronts.
- `expo install --fix` could not write the optional `expo-status-bar` / `expo-web-browser` config plugins into the dynamic `app.config.ts`; both are no-ops without options, so they were not added.
- Crashlytics: dSYM upload during simulator builds logs "upload-symbols failed or timed out" (non-fatal) until Crashlytics is enabled in the console; DEBUG builds never send crash reports (`crashlytics_debug_enabled: false`). First real reports come from TestFlight/App Store builds.
- Drag-to-reorder envelopes (SPEC §4.2) is up/down buttons + VoiceOver actions in Edit mode.
- expo-doctor 19/20: 17 Expo packages behind the latest SDK 58 patches (pre-existing, not from F1).
- CocoaPods was not installed on this Mac (no Homebrew). Installed user-locally: `gem install --user-install cocoapods` (1.17.0). Before `npm run ios:sim` / `pod install`, run `export PATH=$HOME/.gem/ruby/2.6.0/bin:$PATH LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8` (without a UTF-8 locale CocoaPods on the system Ruby 2.6 crashes with `Encoding::CompatibilityError`; the project path has spaces).

## P1 ownership map
- A: src/lib/budget/** (not types.ts), src/lib/money/**, src/lib/time/**, src/lib/data/** (not types.ts, repositories.ts, backend.ts, DataProvider.tsx), hooks use-async-data/use-clock/use-month/use-budget/use-envelopes/use-transactions/use-assignments/use-settings/use-dev-controls.
- B: src/components/ui/**, src/components/{envelopes,transactions,assign,onboarding,settings,common}/**, src/app/** (not paywall.tsx), src/lib/haptics/**, src/global.css, other new src/hooks/* (not A's/C's), i18n common/onboarding/envelopes/transactions/assign/settings/errors.
- C: src/lib/analytics/** (not events.ts), src/lib/purchases/** (not types.ts), src/lib/entitlements/** (tests; index.ts additive only), src/lib/security/**, src/lib/export/**, src/components/paywall/**, src/app/paywall.tsx, firebase.json, i18n paywall, hooks use-pro/use-entitlements/use-csv-export/use-app-lock/use-analytics-consent.
- D: scripts/**, assets/**, site/**, src/components/brand/**, src/lib/brand/**, README.md, src/**/__checks__/** (i18n coverage, theme drift, analyticsId lint).
