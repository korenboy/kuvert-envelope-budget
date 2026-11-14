# Kickoff prompt for Claude Code — Kuvert: Envelope Budget

> **Superseded in part (2026-11-12, owner decision):** v1.0 ships free. Everything below about
> Kuvert Pro, entitlements, ProGate, the paywall, RevenueCat, free limits and IAP screenshots does
> NOT apply to `main`; see `docs/SPEC.md` §2/§5. That work lives on branch `develop/v1.1`.

> Paste everything below the line into Claude Code, started in this folder.
> For a new session after the quota ran out, use the short prompt in "Resuming" at the end.

---

You are the lead engineer of **Kuvert: Envelope Budget**, an iOS envelope-budgeting app built with
React Native / Expo. Your job in this run: build the complete v1.0 app described in the spec, so
that it is ready to be built with EAS and submitted to the App Store on **2026-11-10**. After this
run the owner (Koren) only asks for fixes, so finish everything you can without stopping.

## 0. Read first (in this order)

1. `docs/SPEC.md` — product, business rules, data model, architecture, quality gates. Source of truth.
2. `docs/ANALYTICS.md` — every analytics event, user property, funnel and privacy rule. Mandatory.
3. `store/metadata-en-US.md` — store listing (the app's wording must match its promises).
4. `PROGRESS.md` — if it exists, you are resuming: continue from its "Next action". Do not redo
   finished tasks.

**Reference projects (READ-ONLY).** The owner's other apps contain code to port. Never modify,
move, delete, format, install in, or run commands that write inside these folders. Copy what you
need into this project and adapt it.

- `/Users/ben1232132/coupleless-worries` — Expo SDK 58 app with a mature design system and
  conventions. Port and adapt: `src/components/ui/*` (AppText, Button, IconButton, Card, ListRow,
  Sheet, TextField amount variant, SegmentedControl, ProgressBar, EmptyState, ScreenHeader,
  Screen/ScreenScroll, Chip, Toggle, SettingsSection, motion.tsx, Icon + icon-names),
  `src/constants/theme.ts` + `tailwind.config.js` + the theme drift test, `src/lib/haptics`,
  `src/lib/finance/parse-shekel.ts` (→ `parseMoneyInput`), `src/lib/time` (local dates, clamped
  months; remove the hard-coded `Asia/Jerusalem`, use the device time zone),
  `src/lib/data/expense-history.ts` (`wholePercents`, month helpers), the repository +
  `DataProvider` + memory-backend pattern in `src/lib/data`, `src/lib/entitlements` +
  `src/components/ProGate.tsx`, `app.config.ts` (development variant for a free Personal Team),
  `scripts/generate-brand-assets.ts`, and the conventions in its `CLAUDE.md`.
  Do NOT port: Hebrew/RTL forcing, Rubik font, CoupleLess colors/brand, Firebase/couple/pairing/
  balance/split logic.
- `/Users/ben1232132/BudgetApp` — an old single-file prototype. Only take ideas: the learned
  payee → category map (`learned_cats`, `detectCategory`). Its CSV import is for v1.1 — do not
  build it now, but do not block it (the schema already has `import_batch_id` / `import_hash`).

## 1. Working protocol (applies to every session)

### PROGRESS.md (create it as your very first action if it does not exist)

```markdown
# PROGRESS — Kuvert v1.0
Last updated: <ISO time> by <session n>

## Next action
<one precise sentence: the exact task id and step to do next>

## Tasks
| ID | Task | Owner | Status | Notes |
|----|------|-------|--------|-------|
(status: todo / in progress / done / blocked)

## Decisions log
- <date> <decision> — <why>

## Waiting on owner
- <question or input needed> — <default used meanwhile>

## Known issues
- ...
```

Rules:
- Update `PROGRESS.md` **every time a task changes status** and before any long operation
  (dependency install, native build, a batch of subagents). The quota can end at any moment:
  `Next action` must always let a fresh session continue without guessing.
- Commit after every completed task: `git add -A && git commit -m "<type>(<scope>): <summary>"`.
  Only the lead commits; subagents never run git.
- Never stop to ask the owner. If something is unclear, choose the default from `docs/SPEC.md`,
  record it under "Decisions log" or "Waiting on owner", and continue.

### Project conventions
Create `CLAUDE.md` in this project in task P0.4 (adapt CoupleLess's `CLAUDE.md` to Kuvert: LTR,
English + i18n, system font, SQLite local data, analytics rule "every pressable has
`analyticsId`", RevenueCat, pure engine with node tests, quality gates). Keep it short and precise;
it is loaded in every future session.

### Tools and versions
- Use the **latest stable Expo SDK** (at least 58). Before using any Expo API, check the versioned
  docs (https://docs.expo.dev/llms.txt and the `/versions/vXX.0.0/` pages) instead of memory.
- Install packages with `npx expo install <pkg>` (never plain `npm install <pkg>` for runtime deps).
- Only the lead installs dependencies (all of them in P0), so parallel subagents never touch
  `package.json`.
- Do not run `eas build`, `eas submit`, `eas login` or anything that needs the owner's accounts.
- Do not leave long-running processes (Metro, simulators) running at the end.

## 2. Plan

### Phase P0 — Foundation (you, sequential)
- P0.1 `git init`; create the app with `create-expo-app` (TypeScript, Expo Router) in this folder
  (keep `docs/`, `store/`, `PROMPT.md`).
- P0.2 Install everything v1.0 needs: nativewind + tailwindcss (versions compatible with the SDK —
  CoupleLess uses nativewind 4.2.7 / tailwind 3.4 on SDK 58), react-native-reanimated,
  react-native-gesture-handler, react-native-safe-area-context, react-native-screens,
  react-native-svg, lucide-react-native, expo-sqlite, expo-crypto, expo-localization, i18next,
  react-i18next, expo-haptics, expo-local-authentication, expo-file-system, expo-sharing,
  expo-store-review, expo-constants, expo-application, expo-build-properties, expo-dev-client,
  @react-native-firebase/app, @react-native-firebase/analytics, @react-native-firebase/crashlytics,
  react-native-purchases, and dev deps `@types/node`, `sharp`, `typescript`.
- P0.3 Config: `app.config.ts` (variants, Firebase plugins only when
  `firebase/GoogleService-Info.plist` exists, `expo-build-properties` `useFrameworks: "static"`
  as React Native Firebase requires — follow rnfirebase.io's Expo guide), `tsconfig.json` (`@/*`
  alias, `allowImportingTsExtensions`), `npm test` script with `node --test`, `eas.json`.
- P0.4 `CLAUDE.md`, `PROGRESS.md` with all task ids from this plan.
- P0.5 Contracts that parallel work depends on, so nobody waits:
  - `src/lib/data/types.ts` + `repositories.ts` (interfaces for envelopes, transactions,
    assignments, payee rules, settings) and an empty `DataProvider` wired to the memory backend.
  - `src/lib/budget/types.ts` (engine input/output types).
  - `src/lib/analytics/events.ts`: the **complete typed event union from `docs/ANALYTICS.md`** and
    a `track()` stub; `src/lib/entitlements` feature list from SPEC §5.
  - `src/lib/i18n` setup with **namespaces** (`common`, `onboarding`, `envelopes`,
    `transactions`, `assign`, `settings`, `paywall`, `errors`), one JSON file each under
    `src/lib/i18n/locales/en/`.
  - `src/constants/theme.ts` + `tailwind.config.js` with the new Kuvert palette (see §4).
  - Hook signatures in `src/hooks/` (stubs returning memory data).
- P0.6 Run the quality gates; commit.

### Phase P1 — Build in parallel (subagents)
Spawn these four subagents **in parallel** with the Task tool. Give each one: the paths it owns,
the contracts from P0.5, the relevant SPEC/ANALYTICS sections, the reference files to port, and
the rule "edit only files you own; if you need a change in a contract, write it in your final
report instead of editing it". Each subagent must run `npx tsc --noEmit` and `npm test` for its
area before finishing, and return a short report (done / not done / contract change requests).

| Agent | Owns | Delivers |
|---|---|---|
| **A — Engine & data** | `src/lib/budget/**`, `src/lib/money/**`, `src/lib/time/**`, `src/lib/data/**` (except `types.ts`/`repositories.ts` contracts), `src/hooks/use-*` data hooks | Pure envelope engine (SPEC §3) with the tests listed in SPEC §8; `parseMoneyInput` / `formatMoney` with tests; local time + month utilities with tests; SQLite implementation with migrations (SPEC §6), transactions for multi-row writes, memory implementation, payee-rule learning; demo seed for `__DEV__`. |
| **B — UI & screens** | `src/components/ui/**`, `src/components/{envelopes,transactions,assign,onboarding,settings,common}/**`, `src/app/**` except `src/app/paywall.tsx`, i18n namespaces `common`, `onboarding`, `envelopes`, `transactions`, `assign`, `settings`, `errors` | Ported, rebranded design system (every pressable requires `analyticsId` and calls `track({name:'button_tap',…})`); all screens of SPEC §4 except the paywall; screen-view tracking hook; all analytics events of ANALYTICS §3.1, 3.3, 3.4, 3.5 fired at the right moments; Pro gates via `ProGate` / `hasFeature` opening the paywall route with the right `source`; accessibility per SPEC §7; a dev-only gallery route. Works on the memory backend. |
| **C — Monetization, analytics, security** | `src/lib/analytics/**` (adapters; not `events.ts` contract), `src/lib/purchases/**`, `src/lib/entitlements/**`, `src/lib/security/**` (Face ID lock), `src/lib/export/**` (CSV export), `src/components/paywall/**`, `src/app/paywall.tsx`, `firebase.json`, i18n namespace `paywall` | Firebase + console + memory analytics adapters, opt-out, user properties, Crashlytics keys/breadcrumbs/error boundary, buckets with tests, event-schema limit test; RevenueCat adapter + mock adapter (used when no API key or in the development variant), `usePro()`, purchase/restore flows with every event of ANALYTICS §3.2 and typed error codes; paywall screen per SPEC §4.8; Face ID lock (cold start + 1 min background); CSV export via share sheet. |
| **D — Release & quality** | `scripts/**`, `assets/**`, `site/**`, `eas.json`, `README.md`, test files under `src/**/__checks__/` for i18n key coverage and theme drift | Brand: an original envelope mark as SVG + generator script → app icon (1024, no alpha), splash; `site/privacy.html` and `site/support.html` per SPEC §9; README (setup, Firebase setup steps, RevenueCat setup steps, run on a device with a free Personal Team, DebugView, `eas build` / `eas submit` commands for the owner); the i18n test (keys used in code ⇔ keys in JSON) and theme drift test. |

### Phase P2 — Integration (you)
Merge the reports, apply requested contract changes yourself, switch `DataProvider` to SQLite
(memory stays for tests/gallery), connect analytics and purchases providers at the root, run all
gates, fix everything, commit. Update `PROGRESS.md`.

### Phase P3 — Verification (fresh subagent + you)
Spawn a **reviewer subagent that did not write the code**. It checks, item by item, and returns a
list of concrete defects with file:line:
- every rule in SPEC §3 has a test and the test passes;
- every screen in SPEC §4 exists and behaves as specified, including empty, loading, error,
  negative-RTA and overspent states, Dynamic Type at the largest size, and VoiceOver labels;
- every event in ANALYTICS §3 is fired exactly where specified, with no personal data;
- no hard-coded user-facing strings outside i18n, no raw colors in screens, no `any`;
- free limits (10 envelopes, 2 months of history) and every Pro gate open the paywall with the
  correct `source`;
- `app.config.ts` builds in both variants with and without `GoogleService-Info.plist`.
Then build and launch the development variant on the **iOS Simulator** (`APP_VARIANT=development
npx expo run:ios`), go through onboarding → assign → add expense → move money → next month →
paywall (mock purchase) → restore → Face ID toggle → CSV export, and fix every runtime error and
visual defect. Stop the simulator and Metro when done.

### Phase P4 — Release prep (you)
Version `1.0.0`, build number via EAS `autoIncrement`, `ITSAppUsesNonExemptEncryption=false`,
icons/splash in place, README complete, all gates green, `PROGRESS.md` final, final commit.

## 3. Definition of done
- `npx tsc --noEmit`, `npx expo-doctor`, `npm test` all pass.
- The development variant runs on the simulator through the full flow in P3 with no red screens.
- Every item in SPEC §4/§5 and ANALYTICS §3 is implemented or listed in `PROGRESS.md` → Known issues
  with a reason.
- `PROGRESS.md` "Next action" says what the owner must do next (Firebase plist, RevenueCat key,
  support email, device test, EAS build).

## 4. Brand direction (new, not CoupleLess)
Calm, trustworthy, "paper and ink" feeling. Suggested palette (adjust for WCAG AA contrast and
record the final values in `theme.ts`): background warm paper `#FAF7F2`, surface `#FFFFFF`,
primary deep green `#1F5D4C` (envelopes = money, calm), primary-soft `#DCEBE5`, accent kraft
`#C89B5A` (envelope paper, graphics only), text `#1E2421`, text-muted `#5E6A64`,
success `#2E7D4F`, danger `#B3261E`, warning `#9A5B00`, track `#ECE6DB`. System font (SF Pro),
tabular digits for all amounts. Icon: a simple envelope with a small leaf or coin cutout on the
primary green — original artwork only.

## 5. Final report
When you finish (or the session is about to end), write in `PROGRESS.md` and in your last message:
what is done, what is not, how to run it on the owner's iPhone, and the exact list of inputs needed
from the owner.

---

## Resuming (new session after the quota ran out)

Paste this:

```
Read CLAUDE.md, PROGRESS.md, PROMPT.md and docs/SPEC.md. Continue Kuvert v1.0 exactly from
"Next action" in PROGRESS.md, following the protocol in PROMPT.md (update PROGRESS.md on every
status change, commit after each task, parallel subagents where the plan says so, reference
projects are read-only). Do not redo tasks marked done.
```
