// App-wide constants. Owner inputs are marked TODO(owner) and tracked in PROGRESS.md.

/** Support address (owner-provided 2026-11-10). */
export const SUPPORT_EMAIL = 'korenapps.support@gmail.com';
/** site/ on Firebase Hosting (project kuvert-app, deployed 2026-11-10). */
export const PRIVACY_POLICY_URL = 'https://kuvert-app.web.app/privacy.html';
export const SUPPORT_URL = 'https://kuvert-app.web.app/support.html';
/** Apple's standard EULA. */
export const TERMS_OF_USE_URL = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';
/** Shows the "Launch price" badge on the paywall. No remote config. */
export const LAUNCH_PRICE_BADGE = true;
/** Face ID re-locks after this long in the background. */
export const LOCK_AFTER_BACKGROUND_MS = 60_000;
/** Ask for a rating after this many transactions (at most once per 120 days). */
export const REVIEW_PROMPT_AFTER_TRANSACTIONS = 15;
export const REVIEW_PROMPT_MIN_INTERVAL_MS = 120 * 24 * 60 * 60 * 1000;
