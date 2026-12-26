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

The version is set in `app.config.ts` (`package.json` and `src/__checks__/config.test.ts` follow it). Build numbers are managed by EAS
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

## 1.0.2 (localization release)

Prepared on branch `i18n-multilang`. New app languages: Arabic (right to left), Traditional Chinese,
Simplified Chinese, Canadian French. No Pro, no paywall, no new analytics event, no change to the App
Privacy answers. German is not in this release.

**Build number:** EAS assigns it. `eas.json` has `appVersionSource: remote` and `autoIncrement: true` on the
`production` profile, so it is the last remote number + 1. 1.0.1 shipped as build 2, so 1.0.2 is expected to be
**build 3** (higher if another production build was started since). Never set it by hand. To look it up:

```bash
npx eas-cli@latest build:version:get -p ios -e production
```

### Known issues (1.0.2)

- React Native's own VoiceOver state words stay English in every language (for example "radio button, checked",
  "checkbox, unchecked"). The labels themselves are translated.
- Some Arab currencies (EGP, KWD, QAR and others) show only the currency code in the currency list.
- Expo SDK packages: 14 behind (5 minor, 9 patch). Owner decision 2026-12-26: ship 1.0.2 as is, upgrade in v1.1.
  `npx expo-doctor` reports this one failed check.

### Before submission day (owner)

1. Approve the merge of `i18n-multilang` into `main`. Build from `main`, not from the branch.
2. `npx eas-cli@latest build -p ios --profile production`, then `npx eas-cli@latest submit -p ios --latest`
   (uploads to TestFlight only; it does not send anything to review).
3. TestFlight on a real iPhone: first over the installed 1.0.1 (budget and consent answer are kept), then the
   languages. Change them in iOS Settings → General → Language & Region (add the language and make it first).
   - Arabic: the layout is right to left on the **first** launch; home, add a transaction, envelope detail,
     month arrows, amounts with a minus sign, the Face ID prompt, the lock screen.
   - One Chinese language: the same screens, month names, no cut-off text.
4. Ask a native speaker to read the drafts (`store/metadata/REVIEW.md`, Arabic first). Delete the `# DRAFT` line
   from all six files of a locale when it is approved. A locale without approval can stay out of App Store
   Connect; the app still speaks that language.

### Submission-day checklist (App Store Connect)

Texts: `store/metadata/<locale>/`. Never paste the `# DRAFT` line.

- [ ] Apps → Kuvert → **+** next to "iOS App" → new version **1.0.2**.
- [ ] **What's New** for the localizations that already exist:
  - [ ] English (U.S.): `en-US/release_notes.txt`
  - [ ] Spanish (Mexico): the same English text (this localization is in English on purpose)
- [ ] Add each new localization with the language menu at the top right of the version page, then fill
      **every** row:

  | App Store Connect language | Folder | Version page | App Information page |
  |---|---|---|---|
  | Arabic | `ar-SA` | promotional text, description, **What's New**, keywords, Support URL | name, subtitle |
  | Chinese (Traditional) | `zh-Hant` | same | same |
  | Chinese (Simplified) | `zh-Hans` | same | same |
  | French (Canada) | `fr-CA` | same | same |
  | English (U.K.) | `en-GB` (optional) | same | same |
  | English (Australia) | `en-AU` (optional) | same | same |
  | English (Canada) | `en-CA` (optional) | same | same |

  - [ ] Arabic
  - [ ] Chinese (Traditional)
  - [ ] Chinese (Simplified)
  - [ ] French (Canada)
  - [ ] English (U.K.), optional
  - [ ] English (Australia), optional
  - [ ] English (Canada), optional
- [ ] **What's New is needed in every localization you added**, and in Spanish (Mexico). One empty field blocks
      "Add for Review".
- [ ] Support URL in each new localization: `https://kuvert-app.web.app/support.html`. Privacy Policy URL (App
      Privacy page) in each: `https://kuvert-app.web.app/privacy.html`. Both pages are in English only.
- [ ] Screenshots: leave them empty in the new localizations; the store then shows the English (U.S.) ones. Localized
      screenshots do not exist yet.
- [ ] App Privacy: no change (same four data types as 1.0.1, `docs/APP_PRIVACY_1.0.1.md`).
- [ ] Pricing and Availability: do not change the country list (EU stays blocked). China mainland: leave it as it
      is today; Apple asks for an ICP filing number there, and Simplified Chinese does not need that storefront.
- [ ] Build: select the 1.0.2 build. Export compliance is already answered in the build.
- [ ] App Review notes: unchanged (`store/review-notes.md`). No in-app purchase attached.
- [ ] Version release: **Manually release this version**, so you decide when it goes live.
- [ ] Read every localization once more, then **Add for Review** → **Submit for Review**.
- [ ] After it is live: tag `v1.0.2` on `main`.
