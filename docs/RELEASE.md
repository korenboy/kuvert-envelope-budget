# Release and operations notes

Firebase, EAS release, hosting and App Store Connect notes, moved out of the README.

## Firebase setup (Analytics + Crashlytics)

Firebase project **`kuvert-app`** (console: <https://console.firebase.google.com/project/kuvert-app>)
has two iOS apps. Both config files are git-ignored (see `firebase/README.md`; EAS gets them as file environment variables):

| File | Firebase iOS app | Used by |
|---|---|---|
| `firebase/GoogleService-Info.plist` | `com.korenapps.kuvert` | production / preview builds |
| `firebase/GoogleService-Info.dev.plist` | `com.korenapps.kuvert.dev` | development variant (`APP_VARIANT=development`) |

`app.config.ts` picks the file by variant and enables the `@react-native-firebase/app`, `analytics`
and `crashlytics` plugins only when it exists (delete both files and the app still builds, with
analytics logging to the console in development and doing nothing in release). Ad identifiers are
disabled (`withoutAdIdSupport`, `firebase.json`). The plist API keys are client config rather than secrets, but restrict them in Google Cloud Console
(API restrictions and iOS bundle id).

Recreate the config files with the CLI if needed:

```bash
firebase apps:list --project kuvert-app
firebase apps:sdkconfig IOS <app-id> --project kuvert-app -o firebase/GoogleService-Info.plist
```

Console settings (one time): **Crashlytics → Enable** for the iOS apps (the dashboard appears after
the first report from a release build); **Analytics → Admin → Data retention** → 14 months (the
privacy policy promises at most 14); **Admin → Data sharing settings** all off, **Google signals**
off.

### Debugging events with DebugView

Events are batched for up to an hour in normal builds. To see them live:

1. Generate the native project once (`npm run ios:sim`), then open the `.xcworkspace` in `ios/`
   in Xcode.
2. **Product → Scheme → Edit Scheme… → Run → Arguments → Arguments Passed On Launch**, add
   `-FIRDebugEnabled`.
3. Run the app from Xcode (or `npm run ios:sim`; the scheme setting stays until `ios/` is
   regenerated with `--clean`).
4. Open Firebase console → **Analytics → DebugView** and select your device.

To turn debug mode off again, replace the argument with `-FIRDebugDisabled` and run once.

### Funnels

Build the funnels from [`docs/ANALYTICS.md` §6](docs/ANALYTICS.md) in **Analytics → Explore →
Funnel exploration**: Activation (onboarding steps), Pro candidates (`feature_used` by
`feature`), Core habit and Friction. Register the custom dimensions you want to break down by (e.g. `source`, `step`,
`feature`, `button_id`, `screen_name`, `code`) under **Admin → Custom definitions**. Follow the
weekly checklist in `docs/ANALYTICS.md` §7.

## Monetization

None in v1.0 (owner decision 2026-11-12): the app is free and has no purchases SDK. RevenueCat
and the `kuvert_pro_lifetime` IAP are set up for v1.1 on the `develop/v1.1` branch (its README has
the RevenueCat steps). Enroll in the **App Store Small Business Program** before v1.1:
<https://developer.apple.com/app-store/small-business-program/>.

## Release

Version `1.0.0` is set in `app.config.ts`. Build numbers are managed by EAS
(`appVersionSource: remote`, `autoIncrement` on the production profile), so never bump them by hand.

1. Apple Developer Program membership active (paid).
2. Expo account, then:
   ```bash
   npx eas-cli@latest login
   npx eas-cli@latest init        # links the project, writes extra.eas.projectId
   ```
   `app.config.ts` spreads the incoming `...config`, so the project id written by `eas init` is
   kept. If `eas init` cannot edit a dynamic config, it prints the id: add it under `extra.eas.projectId`.
3. Firebase plist as EAS file environment variables (see `firebase/README.md`).
4. Build and submit:
   ```bash
   npx eas-cli@latest build -p ios --profile production
   npx eas-cli@latest submit -p ios --latest
   ```
   EAS creates the distribution certificate and provisioning profile on the first build (let it
   log in to your Apple account). The build is uploaded to App Store Connect / TestFlight.
5. Install from **TestFlight**, run through onboarding, Face ID lock and CSV export, then submit for review.

### Privacy & support pages (Firebase Hosting)

`site/` contains `index.html`, `privacy.html` and `support.html` (no scripts, no trackers, no
external requests). Hosting is configured in the **root** `firebase.json` (`hosting.public: "site"`),
next to the React Native Firebase config (`react-native`). Keep it a single file: RNFB's iOS build
script uses the first `firebase.json` it finds within two levels of the project root, and a second
one (e.g. `site/firebase.json`) would silently drop the RNFB settings (Crashlytics off, ad defaults
on). `src/__checks__/site.test.ts` guards this.

Deployed to Firebase Hosting (project `kuvert-app`, `.firebaserc`):

- Privacy Policy: <https://kuvert-app.web.app/privacy.html>
- Support: <https://kuvert-app.web.app/support.html>

`PRIVACY_POLICY_URL` / `SUPPORT_URL` in `src/constants/app.ts` point there. After editing a page:

```bash
npx firebase-tools@latest deploy --only hosting   # from the project root
```
`SUPPORT_EMAIL` in `src/constants/app.ts` is `korenapps.support@gmail.com`: if you change it,
update the address in `site/*.html` too (the `site.test.ts` check fails until both match).

### App Store Connect checklist

- [ ] App record: name **Kuvert: Envelope Budget**, bundle `com.korenapps.kuvert`, SKU, primary
      language English (U.S.).
- [ ] Listing texts from [`store/metadata-en-US.md`](store/metadata-en-US.md): subtitle, keywords,
      promotional text, description; es-MX localization with the extra English keywords.
- [ ] Screenshots: 6.9" iPhone, `store/screenshots/1-…5-*.png` (1320×2868, regenerate with `scripts/compose-store-screenshots.ts`).
- [ ] Categories: **Finance** (primary), **Productivity** (secondary). Age rating **4+**.
- [ ] Privacy Policy URL and Support URL (Firebase Hosting, above).
- [ ] **App Privacy** (nutrition label): answer exactly as in [`store/app-privacy.md`](store/app-privacy.md).
- [ ] Price **Free**, no in-app purchase attached to 1.0 (Kuvert Pro is v1.1).
- [ ] Export compliance: answered by `ITSAppUsesNonExemptEncryption = false`.
- [ ] Review notes: paste from [`store/review-notes.md`](store/review-notes.md).
- [ ] Small Business Program enrollment.

