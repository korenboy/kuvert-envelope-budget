# PROGRESS — Kuvert v1.0
Last updated: 2026-11-04T09:40Z by session 1

## Next action
P2 (lead, no subagents — usage budget tight until Monday): (1) add 'nothing_to_fill' to fill_to_target_tap.result in events.ts, (2) switch DataProvider to SQLite (createSqliteData, wait behind splash), (3) gates, commit, (4) quick simulator smoke test (onboarding → assign → add expense → paywall mock), fix blocking errors only. Then MONDAY FIRST TASK: full P3 review (see Monday section).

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
| P3a | Quick simulator smoke test (onboarding→assign→expense→paywall mock) | lead | in progress | blocking errors only |
| P3b | FULL P3 review (reviewer subagent, all SPEC/ANALYTICS checks, Dynamic Type, VoiceOver, full simulator flow) | reviewer + lead | todo | DEFERRED to Monday |
| P4 | Release prep | lead | todo | |

## Decisions log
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
- Firebase project + `firebase/GoogleService-Info.plist` (bundle `com.korenapps.kuvert`) — app builds without it (no analytics).
- RevenueCat iOS API key (`EXPO_PUBLIC_REVENUECAT_IOS_KEY`) + product `kuvert_pro_lifetime` in App Store Connect — mock adapter meanwhile.
- Firebase Hosting URL for privacy/support pages — placeholder `https://kuvert-app.web.app`.
- Apple Developer account (2026-11-10) for EAS build/submit.

## Known issues
- CocoaPods was not installed on this Mac (no Homebrew). Installed user-locally: `gem install --user-install cocoapods` (1.17.0). Before `npm run ios:sim` / `pod install`, run `export PATH=$HOME/.gem/ruby/2.6.0/bin:$PATH`.

## P1 ownership map
- A: src/lib/budget/** (not types.ts), src/lib/money/**, src/lib/time/**, src/lib/data/** (not types.ts, repositories.ts, backend.ts, DataProvider.tsx), hooks use-async-data/use-clock/use-month/use-budget/use-envelopes/use-transactions/use-assignments/use-settings/use-dev-controls.
- B: src/components/ui/**, src/components/{envelopes,transactions,assign,onboarding,settings,common}/**, src/app/** (not paywall.tsx), src/lib/haptics/**, src/global.css, other new src/hooks/* (not A's/C's), i18n common/onboarding/envelopes/transactions/assign/settings/errors.
- C: src/lib/analytics/** (not events.ts), src/lib/purchases/** (not types.ts), src/lib/entitlements/** (tests; index.ts additive only), src/lib/security/**, src/lib/export/**, src/components/paywall/**, src/app/paywall.tsx, firebase.json, i18n paywall, hooks use-pro/use-entitlements/use-csv-export/use-app-lock/use-analytics-consent.
- D: scripts/**, assets/**, site/**, src/components/brand/**, src/lib/brand/**, README.md, src/**/__checks__/** (i18n coverage, theme drift, analyticsId lint).

## Monday — first task
- Run the full P3 review: spawn a reviewer subagent that did not write the code (checklist in PROMPT.md §P3: SPEC §3 rules↔tests, every SPEC §4 screen incl. empty/loading/error/negative-RTA/overspent, Dynamic Type max, VoiceOver, ANALYTICS §3 events fired exactly where specified, no hard-coded strings/colors/any, free limits + Pro gates → paywall sources, app.config in both variants with/without plist), then the full simulator flow (…→ next month → restore → Face ID toggle → CSV export). Then P4 release prep.
- Known gap to schedule: drag-to-reorder envelopes (SPEC §4.2) — currently up/down buttons + VoiceOver actions.
- Contract request from B: MoveMoneySource could add 'onboarding' (optional).
