# Kuvert: Envelope Budget — Product & Technical Spec (v1.0)

Status: approved by the owner (Koren) on 2026-11-04; release plan changed by the owner on
2026-11-12 (v1.0 ships free, see §2 "Release plan"). This file is the source of truth for v1.0.
Changing a decision marked **[DECIDED]** requires the owner's approval: record the question in
`PROGRESS.md` under "Waiting on owner" and continue with other work.

## 1. Product in one paragraph

Kuvert is an iOS envelope-budgeting app (a.k.a. "cash stuffing") for people who do not want to
connect their bank. Money comes in, the user "stuffs" it into envelopes, spending comes out of
envelopes, and leftovers roll over to next month. Everything is stored on the device, works fully
offline and needs no account. v1.0 is free with every feature; Kuvert Pro (a one-time purchase)
arrives in v1.1. Primary market: US (English). Second market: Germany (German, update 1.1). Deadline: ready to submit to the App Store on 2026-11-10.

## 2. Decisions [DECIDED]

| Topic | Decision |
|---|---|
| Release plan | **Owner decision 2026-11-12:** v1.0 ships **free, all features unlocked, no Pro, no paywall, no in-app purchase**. No dormant paywall code and no remote flags on `main`; the RevenueCat SDK is not in the v1.0 build. Kuvert Pro (lifetime IAP), German and new features move to **v1.1**, developed on branch `develop/v1.1` (worktree `../kuvert-v1.1`). `main` = the v1.0 free release. |
| Founders | Every v1.0 install stores a local founder marker on first launch (settings `founder` + `install_version`, §5, §6) so v1.1 can grandfather these users. |
| Platform | iOS only for v1.0 (iPhone; iPad runs the iPhone layout). Code stays cross-platform. |
| Name | `Kuvert: Envelope Budget` (display name on the home screen: `Kuvert`). |
| Bundle id | `com.korenapps.kuvert` (production), `com.korenapps.kuvert.dev` (development variant). |
| Languages | English, Arabic (`ar`), Traditional Chinese (`zh-Hant`), Simplified Chinese (`zh-Hans`) and Canadian French (`fr-CA`) from **1.0.2**; the device language is used, with English as the fallback. German in v1.1. Every user-facing string goes through i18n from day one. **Changed 2026-12-26 (owner):** was "English in v1.0"; 1.0.2 is the localization release for more storefronts (EU stays on hold). |
| Direction | Follows the language: RTL for Arabic, LTR otherwise. Always use logical properties (`start`/`end`, `ms-`/`me-`/`ps-`/`pe-`). **Changed 2026-12-26 (owner):** was "LTR"; Arabic ships in 1.0.2. |
| Storage | Local only: `expo-sqlite`. No server, no account, no cloud sync in v1.0. |
| Backup | The SQLite file lives in the app's Documents directory (default for expo-sqlite), so it is included in the user's regular iPhone/iCloud device backup. Never put it in Caches. |
| Money | Integer minor units (cents). Never floats. One currency per budget, chosen in onboarding (default from the device locale). |
| Monetization | **v1.0: free, no purchases.** From v1.1: Free + **Kuvert Pro** as a single **non-consumable lifetime** in-app purchase, no subscription (pricing decided for v1.1 on `develop/v1.1`). |
| Purchases | v1.1 only: RevenueCat (`react-native-purchases`). Entitlement id `pro`. Product id `kuvert_pro_lifetime`. Offering `default`. |
| Free limits | **None in v1.0** (unlimited envelopes, full history). Any v1.1 limits are decided on `develop/v1.1` and must respect the founder marker. |
| Analytics | PostHog (EU cloud, usage events) + Firebase Crashlytics (crashes) — changed from Firebase Analytics by the owner on 2026-11-17. **Opt-in since 1.0.1** (owner, 2026-11-23): a consent sheet before onboarding; nothing is sent (PostHog or Crashlytics) unless the user taps "Allow"; changeable in Settings. Anonymous. Never log amounts (not even bucketed), envelope names, payees, notes or free text. No ATT prompt, no IDFA. Closed event catalog in `docs/ANALYTICS.md`. |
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
9. **Archiving** an envelope hides it from the home screen. Its history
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
   Transport, Fun, Savings. "Add your own" row. Each envelope has an emoji. No maximum; show the
   count ("6 envelopes selected").
4. **How much money do you have to budget right now?** — amount field (creates an income
   transaction "Starting balance", today). Skippable ("I'll add it later").
5. **Stuff your envelopes** — the Assign sheet (4.4) inline, with "Fill evenly" and manual amounts.
   Skippable.
6. **Done** → Envelopes home.

### 4.2 Envelopes (home)
- Header: month name with previous/next arrows (any month, no limit).
- **Ready to Assign card**: amount (danger color if negative), button "Assign" (opens 4.4).
- Envelope list (custom order, drag to reorder in an "Edit" mode): emoji, name, available amount,
  fill bar, small caption "Spent $X of $Y" when a target exists, overspent badge when negative.
- Empty state when no envelopes. "New envelope" row at the end (no envelope limit).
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
- Currency (changing it only changes the display symbol; warn that amounts are not converted).
- Face ID lock — `expo-local-authentication`; lock on cold start and after 1 minute in background.
- Export transactions to CSV — `expo-file-system` + `expo-sharing`.
- Archived envelopes (restore).
- Share anonymous usage & crash data — opt-in (consent sheet on first launch, `analytics_consent`), toggle.
- Contact the developer (mailto `SUPPORT_EMAIL`), Rate Kuvert (`expo-store-review`),
  Privacy Policy (link), Terms of Use (Apple's standard EULA link), version + build number.
- Developer section in `__DEV__` builds only: reset data, seed demo data, component gallery.

### 4.8 Paywall
Not in v1.0 (owner decision 2026-11-12). The paywall, Restore Purchases and every Pro gate live
on `develop/v1.1`.

## 5. Free vs Pro [DECIDED]

**v1.0: everything is free** (owner decision 2026-11-12):

| Feature | v1.0 |
|---|---|
| Active envelopes | Unlimited |
| Transactions, assigning, moving money, targets, rollover | ✓ |
| History browsing | All months |
| Face ID lock | ✓ |
| CSV export | ✓ |

No `hasFeature`/entitlements code, no Pro labels, no prices on `main`. The Free vs Pro split
(previous plan: 10 envelopes, current + 2 months, Face ID and CSV export in Pro) moves to v1.1 and
is re-decided there; the `feature_used` event (ANALYTICS §3) measures these features in v1.0.

**Founder marker.** On every launch the app calls `settings.markInstall(appVersion)`
(`src/lib/data/install-marker.ts`, pure, tested). The first launch stores `founder`,
`install_version` and `install_date` (local `YYYY-MM-DD`, since 1.0.1; never sent anywhere) in the
settings table, in one transaction; it is never overwritten afterwards,
so an update keeps the original values. `founder = true` when the installing version is before
`FIRST_PAID_VERSION` (`1.1.0`), i.e. for every v1.0.x install. Only `markInstall` writes the
marker (`settings.set` rejects these keys) and a dev reset keeps it. Pure helper `isFounder(version)`
(not wired to any UI in v1.0). v1.1 grandfathers founders:
they keep every feature that was free when they installed ("never move a free feature behind Pro"
applies to them). **Confirmed by the owner 2026-11-14 [DECIDED]:** founder = first installed
before 1.1.0; founders keep every feature that was free at install; the four `feature_used` values
(ANALYTICS §3) stay.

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
-- settings keys: currency, onboarding_completed, analytics_consent (unset|accepted|declined;
-- 1.0.0's analytics_enabled='0' reads as declined), face_id_enabled, last_review_prompt_at,
-- founder ('1'/'0'), install_version ('1.0.0'), install_date ('2026-11-23') — founder marker, §5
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
src/components/...  feature components (envelopes, transactions, assign, onboarding)
src/hooks/          hooks (useEnvelopes, useMonth, useReadyToAssign, useTransactions, ...)
src/lib/budget/     pure engine + tests
src/lib/money/      parseMoneyInput / formatMoney (+ tests)
src/lib/time/       local dates, months, injected clock (+ tests)
src/lib/data/       repositories, sqlite, memory, migrations
src/lib/analytics/  typed event API + runtime schema, consent gate, PostHog + Crashlytics adapters (+ tests)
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
  requires an `analyticsId` prop (TypeScript-enforced): a stable snake_case id used as the
  control's `testID`. (`button_tap` was removed in 1.0.1: not in the owner's event catalog.)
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
    free Personal Team cannot sign (port CoupleLess `app.config.ts`).
  - `production` (default) → `com.korenapps.kuvert`.
- React Native Firebase needs `GoogleService-Info.plist`. `app.config.ts` must include the Firebase
  plugins **only if the file exists** (`./firebase/GoogleService-Info.plist`), so the app builds
  before the owner creates the Firebase project; the analytics module then falls back to the
  no-op adapter (logging to the console in `__DEV__`).
- `eas.json` profiles: `development` (dev client, internal), `preview` (internal), `production`
  (store, `autoIncrement` build number). Do not run `eas build`/`eas submit` — the owner runs them
  after his Apple Developer account is active (2026-11-10).
- `ITSAppUsesNonExemptEncryption = false`, `NSFaceIDUsageDescription`, portrait only,
  `supportsTablet: false` for v1.0.
- App icon and splash: generate from an SVG with a script (pattern: CoupleLess
  `scripts/generate-brand-assets.ts` with `sharp`). 1024×1024 icon, no transparency.
- `site/privacy.html` and `site/support.html`: static pages for Firebase Hosting (the owner
  deploys). Privacy text must match reality: budget data stays on device; anonymous usage and
  crash data via Google Firebase; no purchases in v1.0; no tracking, no ads, no sale of data; analytics can be turned off in Settings; contact `SUPPORT_EMAIL`.

## 10. Owner inputs still needed (track in PROGRESS.md)

- `SUPPORT_EMAIL` (placeholder constant until provided).
- `firebase/GoogleService-Info.plist` (owner creates the Firebase project, iOS app with bundle
  `com.korenapps.kuvert`).
- (v1.1 only) RevenueCat iOS API key, product `kuvert_pro_lifetime` in App Store Connect.
- Apple Developer account (paid on 2026-11-10).

## 11. Known issues (deferred to 1.0.3 / 1.1, owner decision 2026-12-26)

- Sheets: hiding the software keyboard while a sheet is already open leaves the keyboard's Done bar
  over the footer button until the field is refocused.
- iPhone SE: with the keyboard open, the Assign screen list is very short.
- iPhone SE: onboarding step 3 title overlaps the progress bar.
