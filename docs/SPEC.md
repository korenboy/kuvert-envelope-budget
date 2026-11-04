# Kuvert: Envelope Budget — Product & Technical Spec (v1.0)

Status: approved by the owner (Koren) on 2026-11-04. This file is the source of truth for v1.0.
Changing a decision marked **[DECIDED]** requires the owner's approval: record the question in
`PROGRESS.md` under "Waiting on owner" and continue with other work.

## 1. Product in one paragraph

Kuvert is an iOS envelope-budgeting app (a.k.a. "cash stuffing") for people who do not want to
connect their bank. Money comes in, the user "stuffs" it into envelopes, spending comes out of
envelopes, and leftovers roll over to next month. Everything is stored on the device, works fully
offline, needs no account, and Pro is a one-time purchase. Primary market: US (English). Second
market: Germany (German, update 1.1). Deadline: ready to submit to the App Store on 2026-11-10.

## 2. Decisions [DECIDED]

| Topic | Decision |
|---|---|
| Platform | iOS only for v1.0 (iPhone; iPad runs the iPhone layout). Code stays cross-platform. |
| Name | `Kuvert: Envelope Budget` (display name on the home screen: `Kuvert`). |
| Bundle id | `com.korenapps.kuvert` (production), `com.korenapps.kuvert.dev` (development variant). |
| Languages | English in v1.0. German in v1.1. Every user-facing string goes through i18n from day one. |
| Direction | LTR. Still use logical properties (`start`/`end`, `ms-`/`me-`/`ps-`/`pe-`). |
| Storage | Local only: `expo-sqlite`. No server, no account, no cloud sync in v1.0. |
| Backup | The SQLite file lives in the app's Documents directory (default for expo-sqlite), so it is included in the user's regular iPhone/iCloud device backup. Never put it in Caches. |
| Money | Integer minor units (cents). Never floats. One currency per budget, chosen in onboarding (default from the device locale). |
| Monetization | Free + **Kuvert Pro** as a single **non-consumable lifetime** in-app purchase. Launch price **$14.99** (price raised to $19.99 with v1.1 — that is done in App Store Connect, not in code). No subscription. |
| Purchases | RevenueCat (`react-native-purchases`). Entitlement id `pro`. Product id `kuvert_pro_lifetime`. Offering `default`. |
| Free limits | Up to **10 active envelopes**; history browsing: current month + 2 previous months. |
| Analytics | Firebase Analytics + Crashlytics via React Native Firebase. Anonymous. Never log amounts, envelope names, payees or notes. User can turn analytics off in Settings. No ATT prompt, no IDFA. See `docs/ANALYTICS.md`. |
| Design | New brand (not CoupleLess). System font (SF Pro). Light mode only in v1.0, semantic tokens so dark mode can come later. |
| CSV import | **Not in v1.0.** Ships in v1.1 as Pro. Data model already supports it (see §6). |

## 3. The envelope model (business rules)

All amounts are integer minor units. "Month" means a local calendar month `YYYY-MM` in the device
time zone. Dates are local wall dates `YYYY-MM-DD`; never compute "today" with
`new Date().toISOString()` (UTC bug) — use the injected clock.

1. **Income** adds money to **Ready to Assign (RTA)**. Income has no envelope.
2. **Assigning** moves money from RTA into an envelope for a given month (an *assignment* row,
   positive). Un-assigning is a negative assignment.
3. **Moving money** between envelopes = two assignments in the same month: `-x` on the source,
   `+x` on the target. RTA does not change.
4. **Expense** reduces one envelope's available balance. Every expense has exactly one envelope.
5. **Envelope available (as of month M)** = sum of all assignments to it with month ≤ M − sum of
   all its expenses dated in months ≤ M. Leftovers therefore roll over automatically, and an
   overspent (negative) envelope stays negative until the user covers it.
6. **RTA (as of month M)** = sum of all income dated ≤ end of M − sum of all assignments with
   month ≤ M. RTA may go negative (assigned more than received): show it in the danger color with
   the hint "You assigned more than you have".
7. **Monthly view of an envelope**: `assigned` (this month), `spent` (this month), `available`
   (rule 5). Fill bar = `available / max(target, assigned this month + rollover)`; clamp 0..1.
8. **Target** (optional, per envelope): a monthly amount. "Fill to target" assigns
   `max(0, target − assigned this month)` (bounded by RTA when RTA > 0; if RTA ≤ 0, show an
   explanation instead). "Fill all to target" does this for every envelope in sort order until RTA
   runs out.
9. **Archiving** an envelope hides it from the home screen and frees a free-plan slot. Its history
   stays. An envelope with a non-zero available balance must be emptied (move money) before
   archiving — the UI offers "Move the balance to…" in the same sheet.
10. **Deleting** an envelope is only allowed when it has no transactions and no assignments;
    otherwise the UI offers Archive.
11. **Editing / deleting a transaction or assignment** recomputes everything (balances are derived,
    never stored).
12. Amount caps: 1 to 999,999,999 minor units per entry.

The rules above live in a **pure TypeScript engine** (`src/lib/budget/`), with no React Native,
Expo or SQLite imports, fully covered by `node --test` tests (see §8).

## 4. Screens (v1.0)

Navigation: Expo Router. Tabs: **Envelopes** (home), **Transactions**, **Settings**. A floating
"+" button on Envelopes and Transactions opens Add Transaction.

### 4.1 Onboarding (first launch only)
1. **Welcome** — value prop: "Envelope budgeting. No bank login. Your data stays on your iPhone."
   CTA "Get started".
2. **Currency** — prefilled from the device locale; searchable list of common currencies.
3. **Pick your envelopes** — template chips (multi-select): Rent / Mortgage, Groceries, Utilities,
   Phone & Internet, Transport / Gas, Insurance, Dining Out, Fun, Shopping, Subscriptions,
   Health, Gifts, Emergency Fund, Savings, Vacation. Pre-selected: Rent, Groceries, Utilities,
   Transport, Fun, Savings. "Add your own" row. Each envelope has an emoji. Max 10 selectable on
   the free plan (show the count "6 of 10").
4. **How much money do you have to budget right now?** — amount field (creates an income
   transaction "Starting balance", today). Skippable ("I'll add it later").
5. **Stuff your envelopes** — the Assign sheet (4.4) inline, with "Fill evenly" and manual amounts.
   Skippable.
6. **Done** → Envelopes home. Then the paywall is shown once (source `onboarding`), dismissible.

### 4.2 Envelopes (home)
- Header: month name with previous/next arrows (free plan: older than 2 months back → Pro gate).
- **Ready to Assign card**: amount (danger color if negative), button "Assign" (opens 4.4).
- Envelope list (custom order, drag to reorder in an "Edit" mode): emoji, name, available amount,
  fill bar, small caption "Spent $X of $Y" when a target exists, overspent badge when negative.
- Empty state when no envelopes. "New envelope" row at the end (free plan: the 11th triggers the
  Pro gate, source `envelope_limit`).
- FAB "+" → Add Transaction.

### 4.3 Add / Edit Transaction (sheet)
- Segmented control: Expense / Income.
- Big amount field with numeric keypad, currency-aware decimal separator.
- Envelope picker (expense only): recently used first; auto-selected from the payee rule when the
  payee matches a learned rule (see §6 `payee_rules`).
- Payee (optional, autocomplete from previous payees), note (optional), date (default today).
- Save → success haptic. Target: an expense in 3 taps (amount, envelope, save).
- Edit mode adds Delete (with confirmation).

### 4.4 Assign / Move money (sheet)
- Shows RTA at the top, live-updating.
- A row per envelope: current available, target, an amount field; "Fill to target" per row and
  "Fill all to target" button.
- Second mode "Move money": from envelope → to envelope → amount.

### 4.5 Envelope detail
- Available, assigned this month, spent this month, target.
- Buttons: Assign, Move money, Edit (name, emoji, target), Archive.
- This month's transactions; month navigation.

### 4.6 Transactions
- Month sections, newest first; filter chips: All / Expenses / Income. Tap → edit sheet.

### 4.7 Settings
- **Kuvert Pro** row (Upgrade / "Pro — thank you" when owned), **Restore Purchases**.
- Currency (changing it only changes the display symbol; warn that amounts are not converted).
- Face ID lock (Pro) — `expo-local-authentication`; lock on cold start and after 1 minute in background.
- Export transactions to CSV (Pro) — `expo-file-system` + `expo-sharing`.
- Archived envelopes (restore).
- Share anonymous usage data (analytics + crash reports) — on by default, toggle.
- Contact the developer (mailto `SUPPORT_EMAIL`), Rate Kuvert (`expo-store-review`),
  Privacy Policy (link), Terms of Use (Apple's standard EULA link), version + build number.
- Developer section in `__DEV__` builds only: reset data, seed demo data, toggle mock Pro.

### 4.8 Paywall (full-screen modal)
- Title "Kuvert Pro", subtitle "Pay once. Own it forever. No subscription."
- Benefits list: Unlimited envelopes, Full history, Face ID lock, CSV export, Every future Pro
  feature (CSV import, recurring transactions and widgets are planned for v1.1 — say "coming
  soon", never promise dates).
- Price from RevenueCat (`product.priceString`), never hard-coded. Show "Launch price" badge
  from a remote-free constant `LAUNCH_PRICE_BADGE = true`.
- Primary button "Unlock Pro — {price}", "Restore Purchases", close (X), links to Privacy Policy
  and Terms of Use (Apple requires them on the paywall).
- Sources (for analytics): `onboarding`, `envelope_limit`, `history_limit`, `face_id`,
  `csv_export`, `settings`, `home_banner`.

## 5. Free vs Pro [DECIDED]

| Feature | Free | Pro |
|---|---|---|
| Active envelopes | 10 | Unlimited |
| Transactions, assigning, moving money, targets, rollover | ✓ | ✓ |
| History browsing | Current + 2 previous months | All |
| Face ID lock | — | ✓ |
| CSV export | — | ✓ |
| v1.1: CSV import, recurring transactions, widgets | — | ✓ (marked "coming soon") |

Gate with a single `hasFeature(feature)` function (pattern from CoupleLess
`src/lib/entitlements`). Features: `unlimited_envelopes`, `full_history`, `face_id_lock`,
`csv_export`, `csv_import`, `recurring`, `widgets`. Never check the plan name in UI code. Never move
a free feature behind Pro later.

## 6. Data model (SQLite)

Use `expo-sqlite` (async API). Migrations by `PRAGMA user_version`, one function per version, all
in one transaction. IDs are random strings (e.g. 16-byte base32 via `expo-crypto`). Timestamps are
epoch milliseconds (INTEGER).

```sql
CREATE TABLE envelopes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,              -- 1..40 chars, trimmed
  emoji TEXT NOT NULL,
  sort_order INTEGER NOT NULL,
  target_minor INTEGER,            -- NULL = no target
  archived_at INTEGER,             -- NULL = active
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE transactions (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('expense','income')),
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  envelope_id TEXT REFERENCES envelopes(id),   -- required for expense, NULL for income
  payee TEXT,                      -- 0..60 chars
  note TEXT,                       -- 0..200 chars
  date TEXT NOT NULL,              -- 'YYYY-MM-DD' local
  import_batch_id TEXT,            -- v1.1 CSV import; NULL in v1.0
  import_hash TEXT,                -- v1.1 duplicate detection; NULL in v1.0
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX tx_date ON transactions(date);
CREATE INDEX tx_envelope_date ON transactions(envelope_id, date);
CREATE UNIQUE INDEX tx_import_hash ON transactions(import_hash) WHERE import_hash IS NOT NULL;
CREATE TABLE assignments (
  id TEXT PRIMARY KEY,
  envelope_id TEXT NOT NULL REFERENCES envelopes(id),
  month TEXT NOT NULL,             -- 'YYYY-MM'
  amount_minor INTEGER NOT NULL CHECK (amount_minor <> 0),  -- signed
  transfer_group TEXT,             -- same value on both rows of a move between envelopes
  created_at INTEGER NOT NULL
);
CREATE INDEX asg_envelope_month ON assignments(envelope_id, month);
CREATE TABLE payee_rules (
  payee_key TEXT PRIMARY KEY,      -- normalized payee (lowercase, trimmed, collapsed spaces)
  envelope_id TEXT NOT NULL REFERENCES envelopes(id),
  updated_at INTEGER NOT NULL
);
CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
-- settings keys: currency, onboarding_completed, analytics_enabled, face_id_enabled,
-- paywall_seen_onboarding, last_review_prompt_at
```

`payee_rules` is learned: saving an expense with a payee upserts `payee_key → envelope_id`.
(Idea from the owner's old BudgetApp `learned_cats`; normalize like CoupleLess
`src/lib/shopping/catalog/normalize.ts`, minus the Hebrew-specific steps.)

Data access: repository interfaces in `src/lib/data/repositories.ts`, a SQLite implementation and
an in-memory implementation (for tests and the dev gallery), selected in a `DataProvider`.
Screens use hooks only, never SQL. Balance math only through the engine.

## 7. Architecture & conventions

```
src/app/            Expo Router routes only
src/components/ui/  design-system components (ported from CoupleLess, rebranded)
src/components/...  feature components (envelopes, transactions, assign, paywall, onboarding)
src/hooks/          hooks (useEnvelopes, useMonth, useReadyToAssign, useTransactions, usePro, ...)
src/lib/budget/     pure engine + tests
src/lib/money/      parseMoneyInput / formatMoney (+ tests)
src/lib/time/       local dates, months, injected clock (+ tests)
src/lib/data/       repositories, sqlite, memory, migrations
src/lib/analytics/  typed event API, Firebase adapter, no-op adapter (+ tests)
src/lib/purchases/  RevenueCat adapter, mock adapter, entitlements
src/lib/i18n/       i18next setup; locales/en.json (de.json in v1.1)
src/constants/      theme tokens, templates, limits
```

- TypeScript `strict`. No `any` without a comment. Erasable syntax only in `src/lib/**` pure
  modules; relative imports with `.ts` there so `node --test` runs them (CoupleLess convention).
- NativeWind v4 + Tailwind v3 tokens mirrored from `src/constants/theme.ts`, with a drift test.
- Money: `formatMoney(minor, currency, locale)` via `Intl.NumberFormat` (minor-unit digits from
  `Intl.NumberFormat(...).resolvedOptions().maximumFractionDigits`); `parseMoneyInput(text,
  currency)` adapted from CoupleLess `parseShekelInput` (accepts `.` or `,` as the decimal
  separator, never guesses thousands separators, strips bidi marks and the currency symbol,
  integer math only).
- Every user-facing string is an i18n key in `src/lib/i18n/locales/en.json`. A test fails if a key
  used in code is missing, or if `en.json` has unused keys.
- Every pressable (`Button`, `IconButton`, pressable `ListRow`, `Chip`, `Card` with `onPress`)
  requires an `analyticsId` prop (TypeScript-enforced) and logs `button_tap`.
- Errors shown to the user are typed codes mapped to i18n keys; non-fatal errors are recorded in
  Crashlytics with the code.
- Accessibility: labels on all controls, Dynamic Type works (no fixed heights on text), 44pt
  touch targets, Reduce Motion respected (port `motion.tsx`).

## 8. Quality gates

Run before marking any task done, and all of them at the end:

```bash
npx tsc --noEmit
npx expo-doctor
npm test                # node --test: engine, money, time, analytics schema, i18n keys, theme drift
```

Engine tests must cover at least: rollover across months, overspending and its carry-over,
negative RTA, moving money, fill-to-target with insufficient RTA, archive with balance (rejected),
deleting income that was already assigned, month boundaries, leap years, large amounts.

## 9. Build & release setup

- `app.config.ts` with `APP_VARIANT`:
  - `development` → bundle `com.korenapps.kuvert.dev`, name "Kuvert Dev", strips entitlements a
    free Personal Team cannot sign (port CoupleLess `app.config.ts`). Purchases use the **mock**
    adapter (no StoreKit on a Personal Team build).
  - `production` (default) → `com.korenapps.kuvert`.
- React Native Firebase needs `GoogleService-Info.plist`. `app.config.ts` must include the Firebase
  plugins **only if the file exists** (`./firebase/GoogleService-Info.plist`), so the app builds
  before the owner creates the Firebase project; the analytics module then falls back to the
  no-op adapter (logging to the console in `__DEV__`).
- RevenueCat key from `EXPO_PUBLIC_REVENUECAT_IOS_KEY`; when missing → mock adapter.
- `eas.json` profiles: `development` (dev client, internal), `preview` (internal), `production`
  (store, `autoIncrement` build number). Do not run `eas build`/`eas submit` — the owner runs them
  after his Apple Developer account is active (2026-11-10).
- `ITSAppUsesNonExemptEncryption = false`, `NSFaceIDUsageDescription`, portrait only,
  `supportsTablet: false` for v1.0.
- App icon and splash: generate from an SVG with a script (pattern: CoupleLess
  `scripts/generate-brand-assets.ts` with `sharp`). 1024×1024 icon, no transparency.
- `site/privacy.html` and `site/support.html`: static pages for Firebase Hosting (the owner
  deploys). Privacy text must match reality: budget data stays on device; anonymous usage and
  crash data via Google Firebase; purchases via Apple and RevenueCat; no tracking, no ads, no sale
  of data; analytics can be turned off in Settings; contact `SUPPORT_EMAIL`.

## 10. Owner inputs still needed (track in PROGRESS.md)

- `SUPPORT_EMAIL` (placeholder constant until provided).
- `firebase/GoogleService-Info.plist` (owner creates the Firebase project, iOS app with bundle
  `com.korenapps.kuvert`).
- RevenueCat iOS API key, product `kuvert_pro_lifetime` in App Store Connect (after 2026-11-10).
- Apple Developer account (paid on 2026-11-10).
