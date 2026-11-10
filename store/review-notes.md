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

HOW TO TEST (about 2 minutes)
1. Launch the app: a short onboarding starts. Tap "Get started", keep USD, keep the suggested envelopes, enter an amount such as 2000 (or tap "I'll add it later"), tap "Fill evenly" and finish.
2. After onboarding the Kuvert Pro screen appears once. Close it with the X in the top corner.
3. Home: tap "+" to add an expense (amount, envelope, Save). Tap an envelope to see its details, "Move money" between envelopes, and the month arrows to see the next month (leftovers roll over).

IN-APP PURCHASE
- Product: kuvert_pro_lifetime, Non-Consumable, "Kuvert Pro" - a one-time purchase. There is no subscription.
- Where to find it: Settings > "Upgrade to Kuvert Pro", or tap any Pro feature: Settings > Face ID lock, Settings > Export CSV, the 11th envelope, or going back more than 2 months on the home screen.
- Restore Purchases is on the Pro screen and in Settings.
- The Pro screen links to the Privacy Policy and to Apple's standard Terms of Use (EULA).
- Free version: up to 10 envelopes, unlimited transactions, current month + 2 previous months of history. Pro unlocks unlimited envelopes, full history, Face ID lock and CSV export.

FACE ID
Face ID is only used for the optional app lock (Pro feature, off by default, Settings > Face ID lock). The device passcode is accepted as a fallback. NSFaceIDUsageDescription: "Kuvert uses Face ID to lock your budget."

PRIVACY
- No account, no bank login, no ads, no tracking, no IDFA and no App Tracking Transparency prompt.
- Anonymous usage and crash data are sent to Google Firebase Analytics/Crashlytics (no user ID, never amounts, names, payees or notes). Users can turn this off in Settings > "Share anonymous usage data".
- Purchases are validated with RevenueCat using an anonymous ID.
- Export compliance: the app uses no non-exempt encryption (ITSAppUsesNonExemptEncryption = NO).

Contact: korenapps.support@gmail.com
```

## Attachment

- Screenshot of the in-app purchase for the IAP review: `store/iap-review-screenshot.png`
  (paywall, 1320×2868). Upload it in App Store Connect → In-App Purchases → `kuvert_pro_lifetime`
  → Review Information → Screenshot.
- IAP review note (on the IAP itself): "Unlocks Kuvert Pro forever: unlimited envelopes, full
  history, Face ID lock, CSV export. Shown on the Kuvert Pro screen (Settings > Upgrade to Kuvert Pro)."

## Before you submit

- The IAP `kuvert_pro_lifetime` must be "Ready to Submit" and **added to this app version**
  (App Store Connect → the version → In-App Purchases and Subscriptions), otherwise the reviewer
  cannot buy it and the app is rejected under 2.1.
- The build must have `EXPO_PUBLIC_REVENUECAT_IOS_KEY` set (EAS secret/env). Without it a release
  build shows "store unavailable" on the paywall (by design, no fake purchases).
- Privacy Policy URL and Support URL must open (Firebase Hosting, see PROGRESS.md).
