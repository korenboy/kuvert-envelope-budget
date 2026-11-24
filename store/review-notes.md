# Kuvert — Notes for App Review (App Store Connect → App Review Information)

## Sign-in information

**Sign-in required: No.** (Uncheck "Sign-in required".) Kuvert has no accounts, no login and no
server. All data is stored locally on the device.

## Contact information

- Email: korenapps.support@gmail.com
- First/last name and phone: the owner fills these in.

## Notes (paste into the "Notes" field, ≤ 4000 characters)

```
Thank you for reviewing Kuvert: Envelope Budget.

WHAT THE APP DOES
Kuvert is an envelope budgeting ("cash stuffing") app. The user adds the money they have, assigns it to envelopes (Rent, Groceries, ...), logs spending against envelopes, and leftovers roll over to the next month. There is no bank connection, no account and no sign-in. All budget data is stored only on the device (SQLite in the app's Documents folder) and the app works fully offline.

The app is free. It has no in-app purchases, no subscription and no ads; every feature is available to everyone.

HOW TO TEST (about 2 minutes)
1. Launch the app: a "Help improve Kuvert" sheet appears first; tap Allow or No thanks (the app works the same either way). Then a short onboarding starts. Tap "Get started", keep USD, keep the suggested envelopes, enter an amount such as 2000 (or tap "I'll add it later"), tap "Fill evenly" and finish.
2. Home: tap "+" to add an expense (amount, envelope, Save). Tap an envelope to see its details, "Move money" between envelopes, and the month arrows to see the next month (leftovers roll over).
3. Settings: Face ID lock, Export CSV, archived envelopes and "Share anonymous usage & crash data".

FACE ID
Face ID is only used for the optional app lock (off by default, Settings > Face ID lock). The device passcode is accepted as a fallback. NSFaceIDUsageDescription: "Kuvert uses Face ID to lock your budget."

PRIVACY
- No account, no bank login, no ads, no tracking, no IDFA and no App Tracking Transparency prompt.
- Anonymous usage and crash data are sent to PostHog (EU cloud) and Google Firebase Crashlytics (no user ID, never amounts, names, payees or notes). Nothing is sent until the user taps Allow on first launch; they can change it anytime in Settings > "Share anonymous usage & crash data".
- Export compliance: the app uses no non-exempt encryption (ITSAppUsesNonExemptEncryption = NO).

Contact: korenapps.support@gmail.com
```

## Before you submit

- No in-app purchase is part of v1.0: do **not** add any IAP to this app version (Kuvert Pro
  ships with v1.1 from the `develop/v1.1` branch). No IAP review screenshot is needed.
- App Privacy (1.0.1): four data types (Product Interaction, Crash Data, Other Diagnostic Data,
  Device ID; no Coarse Location), see `docs/APP_PRIVACY_1.0.1.md`.
- Privacy Policy URL and Support URL must open and show the free-release text (redeploy `site/`
  with `firebase deploy --only hosting`, see PROGRESS.md).
