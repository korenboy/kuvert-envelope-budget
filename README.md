# Kuvert: Envelope Budget

**A private, offline envelope-budgeting app for iOS. No bank login, no account, all data stays on the device.**

[![Download on the App Store](https://img.shields.io/badge/App%20Store-Kuvert-0D96F6?logo=apple&logoColor=white)](https://apps.apple.com/il/app/kuvert-envelope-budget/id6833088036)

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/envelopes.png" width="200" alt="Envelopes overview" /><br /><sub>Envelopes</sub></td>
    <td align="center"><img src="docs/screenshots/assign.png" width="200" alt="Assign money to envelopes" /><br /><sub>Assign money</sub></td>
    <td align="center"><img src="docs/screenshots/add-expense.png" width="200" alt="Add an expense" /><br /><sub>Add expense</sub></td>
    <td align="center"><img src="docs/screenshots/monthly-summary.png" width="200" alt="Monthly summary of one envelope" /><br /><sub>Monthly summary</sub></td>
  </tr>
</table>

_Screenshots use built-in demo data._

Kuvert implements the classic "cash stuffing" method: money comes in, you assign it to
envelopes (Rent, Groceries, Fun, ...), spending comes out of an envelope, and whatever is left
rolls over into next month.

## Features

- **Envelopes with monthly targets**, a "Ready to Assign" pool, and a one-tap "Fill all to target".
- **Assign and move money** between envelopes (for example to cover an overspent one).
- **Fast transaction entry**: expense or income, envelope picker, optional payee, date and note.
  The envelope is suggested from your last expense at the same payee.
- **Per-month view** for every envelope: carried over from last month, assigned, spent, target.
- **Rollover**: leftovers carry forward, so sinking funds and savings grow on their own.
- **Archive instead of delete**: envelopes with history are archived and their history stays.
- **Face ID lock** and **CSV export** of your transactions.
- **Local-only data** in SQLite, works fully offline, no sign-up.
- **Opt-in analytics**: nothing is sent to PostHog or Crashlytics unless you accept the consent
  prompt; it can be turned off again in Settings.

## Tech stack

| Area | Choice |
|---|---|
| App | React Native 0.88, Expo SDK 58, Expo Router (file-based routes), React 19 with the React Compiler |
| Language | TypeScript (strict) |
| Styling | NativeWind (Tailwind) with design tokens in `src/constants/theme.ts` |
| Storage | `expo-sqlite` (async API), versioned migrations via `PRAGMA user_version` |
| i18n | i18next + react-i18next, type-checked keys |
| Security | `expo-local-authentication` (Face ID lock) |
| Analytics / crashes | PostHog (events, EU host) and Firebase Crashlytics, both behind a consent gate |
| Build and release | EAS Build and Submit (remote versioning), Firebase Hosting for the privacy and support pages |
| Tests | `node:test` for pure modules and repository-level checks (no Jest) |

## Architecture

```
src/app/            Expo Router routes only (tabs: Envelopes, Transactions, Settings; sheets; onboarding)
src/components/     design system (ui/) and feature components
src/hooks/          the only way screens read and write data
src/lib/budget/     pure envelope engine
src/lib/money/      parseMoneyInput / formatMoney
src/lib/time/       local dates and months, injected clock
src/lib/data/       repositories: SQLite and in-memory backends behind one interface
src/lib/analytics/  typed track(), Firebase / console / memory adapters
src/lib/security/   Face ID app lock
src/lib/export/     CSV export
src/__checks__/     repository-wide checks (see below)
```

Screens never touch SQL or the analytics SDKs. They call hooks, the hooks call repositories, and the
repositories are backed by SQLite in the app and by an in-memory implementation in tests and the
dev gallery. The envelope math lives in `src/lib/budget` as pure functions with no React Native
imports, so it runs under plain Node in the tests.

## Run locally

Requirements: macOS, Xcode, Node.js, CocoaPods.

```bash
npm install
npm run ios:sim        # development variant in the iOS Simulator
```

The development variant (`APP_VARIANT=development`) uses its own bundle id and app name, so it
installs next to the App Store version. `ios/` is generated from `app.config.ts`; never edit it by
hand. In `__DEV__` builds, Settings has a developer section that can seed demo data, and a `/dev`
route shows the design-system gallery.

Firebase is optional locally: without `firebase/GoogleService-Info*.plist` the Firebase plugins are
left out and analytics falls back to the console. PostHog keys go in a git-ignored `.env`
(see `.env.example`).

Quality gates:

```bash
npm run typecheck
npm test
npx expo-doctor
```

## What I learned / engineering decisions

- **Money is integer minor units.** No floats anywhere, and all parsing and formatting goes through
  two functions (`parseMoneyInput`, `formatMoney`).
- **Balances are derived, never stored.** An envelope's available amount is computed by the engine
  from assignments and transactions, so there is no stored balance to drift out of sync.
- **Pure core, thin shell.** The budget engine, money, time and analytics schema have no framework
  imports, which keeps them fast to test and easy to reason about. "Today" is an injected clock, so
  month-boundary behaviour is testable.
- **Two interchangeable data backends.** The SQLite and in-memory repositories implement the same
  interface and the same contract, so the same tests and demo data work against both.
- **Rules enforced by tests, not by memory.** Repository checks fail the build when Tailwind and
  the theme tokens drift apart, when an i18n key is missing or unused, when a pressable has no
  `analyticsId`, when physical `left/right` styles are used instead of logical `start/end`, or when
  a Firebase or SQLite import leaks into UI code.
- **Privacy as a design constraint.** Analytics is opt-in, the event catalog is closed (a
  runtime schema rejects anything not in it), and ad identifiers are disabled. The native Crashlytics
  consent sync has its own test.
- **Operating a real release.** Remote build numbers with EAS, App Privacy labels, review notes and
  hosted privacy/support pages are tracked in the repo; see [`docs/RELEASE.md`](docs/RELEASE.md).

## More documentation

| Document | What it is |
|---|---|
| [`docs/SPEC.md`](docs/SPEC.md) | Product and technical spec |
| [`docs/ANALYTICS.md`](docs/ANALYTICS.md) | Events, privacy rules, funnels |
| [`docs/RELEASE.md`](docs/RELEASE.md) | Firebase setup, EAS release, hosting, App Store checklist |
| [`CLAUDE.md`](CLAUDE.md) | Coding rules for this repo (used by AI coding assistants) |
| [`store/`](store/) | App Store listing, privacy labels, review notes |

## License

No license has been chosen yet, so all rights are reserved. The source is public to show the work;
please ask before reusing it.
