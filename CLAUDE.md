# Kuvert: Envelope Budget

iOS envelope-budgeting app ("cash stuffing"), React Native / Expo SDK 58, Expo Router. Local-only
data (SQLite), no account, Pro = one-time purchase (RevenueCat). Source of truth: `docs/SPEC.md`
(product, rules, data model), `docs/ANALYTICS.md` (events, privacy), `store/metadata-en-US.md`
(store promises). Progress and next action: `PROGRESS.md`. Changing a **[DECIDED]** item in the
spec needs the owner: write it in `PROGRESS.md` → "Waiting on owner".

## Layout

- `src/app/` Expo Router routes only. Tabs: Envelopes (home), Transactions, Settings; modals/sheets
  for add transaction, assign, move money, envelope edit; `/paywall?source=…`; `/dev` (gallery, `__DEV__` only).
- `src/components/ui/` design system; `src/components/<feature>/` feature components.
- `src/hooks/` the only way screens get data (`useBudgetMonth`, `useEnvelopes`, `useTransactions`,
  `useSettings`, `usePro`, `useEntitlements`, …). Screens never import `src/lib/data/*` implementations or SQL.
- `src/lib/budget/` pure envelope engine · `src/lib/money/` `parseMoneyInput`/`formatMoney` ·
  `src/lib/time/` local dates & months · `src/lib/data/` repositories (SQLite + memory) ·
  `src/lib/analytics/` typed `track()` · `src/lib/purchases/` RevenueCat/mock ·
  `src/lib/entitlements/` `hasFeature` · `src/lib/security/` Face ID lock · `src/lib/export/` CSV ·
  `src/lib/i18n/` i18next · `src/lib/errors/` typed error codes · `src/constants/` tokens, templates, app constants.
- Import with `@/*` (→ `src/*`) in app code.

## Language & layout

- English in v1.0, German in v1.1. **Every user-facing string is an i18n key**: namespaces
  `common, onboarding, envelopes, transactions, assign, settings, paywall, errors`, files
  `src/lib/i18n/locales/en/<ns>.json`. Keys are type-checked (`i18next.d.ts`). A test fails on a
  key used in code but missing from JSON, or a JSON key never used.
- LTR, but always logical properties: `ms-/me-/ps-/pe-/start-/end-`, never `ml-/mr-/pl-/pr-/left-/right-`.
- Code, comments, commits in English.

## Pure modules (`src/lib/budget`, `money`, `time`, `analytics/events.ts`, `analytics/buckets.ts`, `entitlements`, `errors`, `data/types.ts`, `data/repositories.ts`, `data/memory`)

- No React Native / Expo / SQLite imports. Erasable TypeScript only (no enums, namespaces,
  parameter properties); `import type` for types; relative imports carry `.ts` (Node needs it).
- Tests: `*.test.ts` next to the code, `node:test` + `node:assert/strict`, first line
  `/// <reference types="node" />`, relative imports (no `@/`). No Jest.
- Money is integer minor units. Never floats, never format by hand: `formatMoney` / `parseMoneyInput`.
- Dates are local `YYYY-MM-DD`, months `YYYY-MM`, device time zone. "Today" comes from the injected
  `Clock` (`useToday()`), never `new Date().toISOString()`.
- Balances are derived by the engine, never stored. All balance math goes through `src/lib/budget`.

## Data

- `expo-sqlite` async API, DB in Documents (included in iPhone backup). Migrations by
  `PRAGMA user_version`, one function per version, in one transaction. Multi-row writes in one
  transaction. Repositories reject with `DataError` (typed `code`).
- The memory backend implements the same interfaces (tests, `/dev` gallery).

## Analytics (hard rules, see docs/ANALYTICS.md)

- Only `track(event)` / `trackScreen(name)` from `@/lib/analytics`; never `@react-native-firebase/*` in UI.
- **Every pressable has `analyticsId`** (TypeScript-required on `Button`, `IconButton`, pressable
  `ListRow`, `Chip`, pressable `Card`, `Toggle`) and logs `button_tap {button_id, screen_name}`.
  `button_id` is stable snake_case (`home_assign`, `paywall_unlock`).
- Never log amounts (use `amountBucket`), envelope names, payees, notes, transaction dates or free text.
- Every error shown to the user is an `AppErrorCode` → `errors:<code>` and is also sent with
  `recordError(error, code)` + `error_shown`.

## Pro

- Gate with `useEntitlements().hasFeature(feature)` / `<ProGate>`; when blocked call
  `requirePro(feature)` (`@/lib/navigation/paywall`) — it logs `pro_feature_blocked` and opens the
  paywall with the right `source`. Never check a plan name. Never move a free feature behind Pro.
- Free: 10 active envelopes, current + 2 previous months. Price always from RevenueCat
  (`product.priceString`), never hard-coded.
- Development variant and missing `EXPO_PUBLIC_REVENUECAT_IOS_KEY` → mock purchases adapter.

## Design system

- Build screens from `@/components/ui` (`Screen`, `ScreenScroll`, `ScreenHeader`, `AppText`, `Button`,
  `IconButton`, `TextField` (amount variant), `Card`, `ListRow`, `Sheet`, `SegmentedControl`, `Chip`,
  `Toggle`, `ProgressBar`, `EmptyState`, `SettingsSection`, `Icon`). No raw `Text`, no hand-styled buttons.
- Tokens in `src/constants/theme.ts`, mirrored in `tailwind.config.js` (drift test). Use classes
  (`bg-background`, `text-text-muted`, `bg-primary`); no hex in screens. Where classes are impossible,
  import `colors` from the theme.
- System font (SF Pro): weights via `AppText weight`, sizes via `variant`. Amounts use `AppText tabular`.
- Icons only through `Icon` (lucide, typed names in `icon-names.ts`); never glyphs/emoji as icons.
  Envelope emoji is content.
- Accessibility: `accessibilityLabel` on every control, Dynamic Type (no fixed text heights),
  44pt touch targets, Reduce Motion respected (`motion.tsx`). Light mode only (`darkMode: 'class'`).
- Haptics only via `@/lib/haptics` (`light()`, `success()`, `warning()`).

## Workflow

- Install with `npx expo install <pkg>` only. Check the versioned Expo docs
  (https://docs.expo.dev/versions/v58.0.0/, https://docs.expo.dev/llms.txt) instead of memory.
- Never edit `ios/` / `android/` (generated); configure via `app.config.ts` and plugins.
- Gates before marking anything done:
  ```bash
  npx tsc --noEmit
  npx expo-doctor
  npm test
  ```
- Simulator: `npm run ios:sim` (development variant). Never leave Metro/simulators running.
- Never run `eas build`, `eas submit`, `eas login`.
- Update `PROGRESS.md` on every task status change; commit after each finished task
  (`<type>(<scope>): <summary>`). Only the lead commits.
- Reference projects `/Users/ben1232132/coupleless-worries` and `/Users/ben1232132/BudgetApp` are
  **read-only**: copy and adapt, never write, install or run anything inside them.
