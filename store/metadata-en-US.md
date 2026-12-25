# Kuvert — App Store listing (approved 2026-11-04; v1.0 free release, owner decision 2026-11-12)

Apple combines words across Title, Subtitle and Keywords; no word is repeated between fields.

## English (U.S.) — primary

**Name** (23/30)
```
Kuvert: Envelope Budget
```

**Subtitle** (28/30)
```
Cash Stuffing, No Bank Login
```

**Keywords** (97/100)
```
planner,money,sinking,funds,saving,bills,paycheck,binder,simple,private,offline,finance,allowance
```

**Promotional Text** (165/170 — editable any time without review)
```
Every feature free: unlimited envelopes, full history, Face ID lock and CSV export. No subscription, no bank login, no account. Your budget never leaves your iPhone.
```

**Description**
```
Kuvert is the envelope budget that stays on your iPhone. No bank login. No account. No subscription.

Envelope budgeting, also known as cash stuffing, is the simplest budget that actually works: give every dollar a job before you spend it. When an envelope is empty, you're done spending in that category. Kuvert brings the cash envelope system to your phone, without the paper envelopes and without handing your bank password to anyone.

HOW IT WORKS
• Add the money you have to budget
• Stuff it into envelopes: Rent, Groceries, Gas, Fun, Savings, or anything you like
• Log spending in three taps and see what's left in every envelope
• Leftover money rolls into next month, so your sinking funds and savings grow on their own
• Overspent? Move money from another envelope with one tap

PRIVATE BY DESIGN
• No bank connection required, ever
• No sign-up, no email, no account
• Your budget is stored only on your device and works fully offline
• Included in your regular iPhone backup

SIMPLE AND FAST
• One clear home screen: what's ready to assign and what's left in every envelope
• Monthly targets with one-tap "Fill to target"
• Made for people who found other budget apps overwhelming

EVERYTHING INCLUDED, FREE
• Unlimited envelopes and transactions
• Full history of every month
• Face ID lock
• Export your transactions to CSV

Questions or ideas? Write to us from Settings. Every message is read by the developer.
```

**What's New in 1.0.2** (not submitted; same text as `store/metadata/en-US/release_notes.txt`; plain text, no markdown)
```
Kuvert now speaks more languages: Arabic, Traditional Chinese, Simplified Chinese and Canadian French.

The app follows your iPhone's language, and in Arabic the whole layout runs from right to left. Dates, numbers and amounts follow your region.

Your budget still stays on your iPhone.
```

**What's New in 1.0.1** (shipped, for reference)
```
You decide what Kuvert shares. When you first open this version, Kuvert asks once whether you want to help improve the app by sharing anonymous usage data and crash reports. From the moment Kuvert asks, nothing is shared unless you tap Allow, and the app works exactly the same whichever you choose.

You can change your answer anytime in Settings → "Share anonymous usage & crash data".

If you had already switched sharing off in the previous version, it stays off and Kuvert won't ask.

Shared data never includes your amounts, envelope names or anything you type. Your budget still stays on your iPhone.
```

## Spanish (Mexico) — extra English keywords for the US store

The US App Store also indexes the es-MX localization. It is filled in English on purpose.

- **Name** (28/30): `Kuvert: Zero-Based Budgeting`
- **Subtitle** (26/30): `Spending & Expense Tracker`
- **Keywords** (98/100): `manager,wallet,goal,household,family,monthly,weekly,daily,debt,payoff,manual,envelopes,spreadsheet`
- Description and promotional text: same as English (U.S.) (the free v1.0 text above; no Pro, no price).
- What's New: same as English (U.S.), in English. App Store Connect requires it for this localization too.

## Screenshots (6.9" iPhone, big headline + small subline)

v1.0 uploads shots 1–5 (`store/screenshots/1-…5-…png`, unchanged: none of them shows Pro UI).
The old shot 6 (Paywall, "Pay once. Own it forever.") is removed from the free release and must
not be uploaded. Optional new shot 6 (needs a fresh simulator capture into
`store/screenshots/raw/6-settings.png`, then add it to `scripts/compose-store-screenshots.ts`):
"Lock it with Face ID" / "Export to CSV any time" on the Settings tab.

| # | Headline | Subline | Screen |
|---|---|---|---|
| 1 | Give every dollar a job | Envelope budgeting, made simple | Envelopes home with funded envelopes |
| 2 | Stuff your envelopes | Split your money in seconds | Assign sheet |
| 3 | Log spending in 3 taps | Always know what's left | Add transaction sheet |
| 4 | No bank login. Ever. | Your data stays on your iPhone | Onboarding privacy screen |
| 5 | Leftovers roll over | Sinking funds grow on their own | Envelope detail with rollover |
| 6 (optional, to capture) | Lock it with Face ID | Export to CSV any time | Settings tab (Privacy & data section) |

## Other App Store Connect fields

- Primary category: Finance. Secondary: Productivity.
- Age rating: 4+.
- Price: Free. No in-app purchases in v1.0 (Kuvert Pro and its IAP move to v1.1, branch
  `develop/v1.1`). Do not create or attach an IAP to the 1.0 submission.
- Privacy Policy URL: `https://kuvert-app.web.app/privacy.html`
- Support URL: `https://kuvert-app.web.app/support.html`
- Marketing URL (optional): `https://kuvert-app.web.app/`
  (`site/` on Firebase Hosting, project `kuvert-app`; redeploy from the project root with `firebase deploy --only hosting`.)
- Support email (App Review contact / site / in-app Contact): `korenapps.support@gmail.com`.
- Enroll in the App Store Small Business Program (15% commission).

## v1.1 (German) notes

The German store indexes German + English (U.K.). German listing targets `haushaltsbuch`;
English (U.K.) can carry extra German keywords.
