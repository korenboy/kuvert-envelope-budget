# PROGRESS — Kuvert v1.0
Last updated: 2026-11-04 by session 1

## Next action
P1 — spawn agents A, B, C, D in parallel (briefs: see Decisions log + CLAUDE.md ownership); when all report, start P2 (integration).

## Tasks
| ID | Task | Owner | Status | Notes |
|----|------|-------|--------|-------|
| P0.1 | git init + create-expo-app (TS, Expo Router) | lead | done | SDK 58.0.23 (latest stable) |
| P0.2 | Install all v1.0 dependencies | lead | done | |
| P0.3 | app.config.ts, tsconfig, npm test, eas.json | lead | done | |
| P0.4 | CLAUDE.md + PROGRESS.md task list | lead | done | |
| P0.5 | Contracts (data types/repos, engine types, analytics events, entitlements, i18n, theme, hook stubs) | lead | done | |
| P0.6 | Quality gates + commit | lead | done | |
| P1.A | Engine & data | agent A | todo | |
| P1.B | UI & screens | agent B | todo | |
| P1.C | Monetization, analytics, security | agent C | todo | |
| P1.D | Release & quality | agent D | todo | |
| P2 | Integration | lead | todo | |
| P3 | Verification (reviewer + simulator run) | reviewer + lead | todo | |
| P4 | Release prep | lead | todo | |

## Decisions log
- 2026-11-04 Expo SDK 58.0.23 (latest stable on npm). RNFirebase 27.1, react-native-purchases 11.0, i18next 26.
- 2026-11-04 `expo-build-properties` ios `useFrameworks: "dynamic"` (not static as PROMPT said) — rnfirebase.io Expo guide + "iOS SPM Support": Firebase Apple SDK 13+ is SPM-only and fails with static linkage. Applied always, because RNFB is autolinked even without the plist.
- 2026-11-04 Firebase plugins + `ios.googleServicesFile` only when `firebase/GoogleService-Info.plist` exists; `extra.firebaseEnabled` tells the analytics module whether Firebase is configured (otherwise console adapter in __DEV__, no-op in release). Analytics plugin uses `withoutAdIdSupport: true` (no IDFA).
- 2026-11-04 i18n uses namespaces `locales/en/<ns>.json` (PROMPT P0.5) instead of a single `en.json` (SPEC §7); keys type-checked via i18next CustomTypeOptions.
- 2026-11-04 Booleans in analytics params are sent as 'true'/'false' strings (usable as dimensions in Firebase).
- 2026-11-04 Archive check uses the envelope's all-time available balance (all assignments − all expenses, any month), so money assigned to future months also blocks archiving.
- 2026-11-04 `npm test` = `node --test "src/**/*.test.ts" "scripts/**/*.test.ts"` (Node 24 glob).
- 2026-11-04 Placeholder text color darkened to #66706B (4.6:1) for AA; full palette contrast notes in theme.ts.
- 2026-11-04 Privacy/support URLs default to `https://kuvert-app.web.app/…` (Firebase Hosting default domain guess) until the owner deploys.

## Waiting on owner
- SUPPORT_EMAIL — placeholder `support@kuvert.app` in `src/constants/app.ts`.
- Firebase project + `firebase/GoogleService-Info.plist` (bundle `com.korenapps.kuvert`) — app builds without it (no analytics).
- RevenueCat iOS API key (`EXPO_PUBLIC_REVENUECAT_IOS_KEY`) + product `kuvert_pro_lifetime` in App Store Connect — mock adapter meanwhile.
- Firebase Hosting URL for privacy/support pages — placeholder `https://kuvert-app.web.app`.
- Apple Developer account (2026-11-10) for EAS build/submit.

## Known issues
