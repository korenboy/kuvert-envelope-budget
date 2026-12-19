# App Store metadata per locale

One folder per App Store Connect localization, named with Apple's locale code (`en-US`, `de-DE`,
`fr-FR`, `pt-BR`, `ja`, `ar-SA`, …). Same file names as fastlane `deliver`, so they can be pasted by
hand into App Store Connect or uploaded later with a tool. Plain text only, no markdown.

| File | Limit | Notes |
|---|---|---|
| `name.txt` | 30 characters | The store name. |
| `subtitle.txt` | 30 characters | |
| `keywords.txt` | 100 characters | Comma-separated, **no spaces** after commas. Apple combines words across name, subtitle and keywords: do not repeat a word between the three. |
| `promotional_text.txt` | 170 characters | Editable any time without a review. |
| `description.txt` | 4000 characters | Translate `en-US/description.txt`; every claim must stay true for this version (no Pro / price while the app is free). |
| `release_notes.txt` | 4000 characters | "What's New" of the version being submitted. Rewrite it for every release. |

`_template/` is the empty set to copy from (it is not a locale). `en-US/` is the source of truth; its
text is the same as `store/metadata-en-US.md` (the older single-file listing, which also holds
screenshots, categories and URLs).

## Add a locale

1. Copy the template: `cp -R store/metadata/_template store/metadata/<locale>` (for example `de-DE`).
2. Translate all six files from `en-US/` (do not machine-translate keywords: research search terms
   in that language). Replace every `TODO`.
3. Run `npm test`: `src/__checks__/store-metadata.test.ts` checks that the files exist, the limits,
   the keyword format and that no `TODO` is left.
4. Screenshots with localized headlines are separate: `scripts/compose-store-screenshots.ts`.
5. Paste into App Store Connect by hand, per localization (this repo never submits anything).

Adding the language to the **app** itself is a different list: `docs/I18N.md`.
