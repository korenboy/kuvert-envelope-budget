# Privacy policy: proposed changes for 1.0.1

> **APPLIED / HISTORICAL.** The current text is `site/privacy.html` and `site/support.html`
> (effective November 28, 2026, not deployed). Open [brackets] below were resolved there; this file is
> kept as the change record only.

Proposal. Applied locally to `site/privacy.html` and `site/support.html` on 2026-11-24 (covering both 1.0.0 and 1.0.1 users; not deployed). Owner verified 2026-11-24 in PostHog (EU project 355236): "Discard client IP data" ON, GeoIP disabled, retention 1 year. Base text: the live page
(`site/privacy.html` on `main`, effective November 14, 2026, which still describes Firebase
Analytics and "on by default"). Facts behind each sentence: `docs/APP_PRIVACY_1.0.1.md`.
Items in [brackets] need the owner.

## Effective date

> Effective date: [date 1.0.1 is released]

## "The short version" — replace the third bullet

Old: "We collect anonymous usage and crash data to improve the app. You can turn it off in Settings."

> Anonymous usage and crash data are shared only if you tap "Allow" when the app asks. You can
> change your answer anytime in Settings.

## Section 2 — replace the whole section

> ### 2. Anonymous usage and crash data (only with your permission)
>
> When you first open Kuvert (or first open it after updating to version 1.0.1), it asks whether
> you want to help improve the app by sharing anonymous usage data and crash reports. No usage events
> and no crash reports are sent before you choose "Allow". If you tap "No thanks", the app works exactly the same.
>
> **Who receives it.** Usage data goes to PostHog (PostHog Inc., data stored in PostHog's EU
> cloud). Crash reports go to Firebase Crashlytics, a service provided by Google. Kuvert no longer
> uses Google Firebase Analytics.
>
> **What is collected (only after "Allow")**
>
> - App usage events from a fixed list, for example "onboarding step viewed", "envelope created",
>   "expense added", "screen viewed", "error shown" (with an error code). Each event can carry only
>   fixed values: a yes/no flag (for example whether a note was added, never the note itself), the
>   number of envelopes as a broad range (for example "6–10"), the name of the screen, or an error
>   code.
> - The app's name, version and build number, and whether it is a test or store build.
> - Device and app information the PostHog SDK adds: device model, iOS version, screen size,
>   language and region setting, time zone, and a random ID created by the app on your device.
>   This ID is deleted when you turn sharing off.
> - Crash reports: stack trace, device model, iOS version, app version, free memory/storage, the
>   number of envelopes as a broad range, the app language, the error code of an error shown to
>   you, and a random installation ID.
> - Like any internet service, PostHog and Google receive your IP address when data is sent.
>   Kuvert turns off location lookup in PostHog, and we enabled the PostHog project setting that
>   discards client IP addresses, so PostHog does not store yours.
>
> **What is never collected**
>
> - Amounts of any kind (not even ranges), balances, envelope names, payees or merchants, notes,
>   transaction dates or anything else you type.
> - Your name, email address, phone number, contacts, precise location or photos.
> - Your bank or card details (Kuvert never connects to a bank).
> - The advertising identifier (IDFA). Kuvert does not ask for tracking permission (App Tracking
>   Transparency) because it does not track you.
> - No session recordings, no automatic capture of taps or screens.
>
> **How long it is kept.** Usage data (PostHog): up to 1 year, then it is deleted automatically.
> Crash reports: at most 90 days.
>
> **Changing your mind.** Open Settings → "Share anonymous usage & crash data" in Kuvert and
> switch it on or off at any time. When you switch it off, the app stops sending data immediately,
> deletes usage events and crash reports that were waiting on your device to be sent, and forgets
> its random usage ID. Data sent before that stays with PostHog and Google for the retention
> period above; to ask for its deletion, contact us [owner: note that without an account the
> request needs the approximate date, since we cannot look you up].
>
> **Updating from an earlier version.** If crash reporting was enabled in version 1.0.0, it may
> keep running for the first moments of the first launch of 1.0.1, until the app has started and
> switched it off; from the screen that asks for your permission onward it runs only if you tap
> "Allow".
>
> PostHog's privacy information: posthog.com/privacy. Google's: firebase.google.com/support/privacy.

## Data retention (internal note for the wording above)

- PostHog keeps events for **1 year on the free plan** (source:
  https://posthog.com/docs/data/events-retention; quoted from the owner, not re-fetched here).
  Check the project's plan before publishing "up to 1 year" in the policy.
- Events above the **monthly free quota are dropped** (not stored), so on a busy month some
  usage data is simply missing; funnel numbers are a sample anyway (only users who tapped "Allow").
- Crash reports (Crashlytics): 90 days, unchanged.

## Section 1 — Face ID sentence (optional wording check)

Unchanged in substance. 1.0.1 no longer sends a "Face ID unlock" event; turning the Face ID lock
on or off is sent as a setting change (on/off only), and only with permission.

## Other pages and texts to align (not edited)

- `site/support.html`: any sentence saying usage data is on by default or mentions Firebase
  Analytics / amount ranges.
- `store/app-privacy.md` (1.0.0 labels): superseded by `docs/APP_PRIVACY_1.0.1.md` for 1.0.1.
- `store/review-notes.md`: mention the consent sheet on first launch if reviewers ask about data.
