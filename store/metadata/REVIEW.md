# Store metadata and strings: what needs a native speaker

Everything here is a **machine-written DRAFT**. Nothing was researched with real App Store search data
(no ASO tool, no budget for one): the keywords are educated guesses from how people talk about the
envelope method in each market. Treat every keyword line as "to be tested", not as "researched".

## Which languages most need a native speaker (most urgent first)

1. **Arabic (ar / ar-SA).** Right-to-left layout plus six plural forms, a Gulf-versus-Saudi register
   question, and the largest gap between "correct" and "natural" in machine Arabic. Also the only
   language where wording choices change how trustworthy a finance app feels. The UAE and Saudi
   markets are the reason it is in the list.
2. **Traditional Chinese (zh-Hant).** The Taiwan downloads are the biggest of the four languages.
   Taiwan, Hong Kong and Macau differ in vocabulary, and the store text relies on search words
   ("信封理財", "記帳") that I could not check against real searches.
3. **Simplified Chinese (zh-Hans).** Same text as zh-Hant, converted by hand to mainland terms. Lower
   risk than 1 and 2, but Singapore users may prefer slightly different wording.
4. **Canadian French (fr-CA).** Lowest risk of the four: the app text is plain and uses "vous". A
   native Quebec reader should still check a few terms (below).
5. **en-GB, en-AU, en-CA.** Only spelling and a few words differ from en-US. A quick read is enough.

## Unsure strings (app, `src/lib/i18n/locales/<lng>/`)

### ar
- "مظروف" for envelope, "تخصيص" for assign and "جاهز للتخصيص" for Ready to Assign are my picks
  (see `docs/i18n-glossary.md`). "ميزانية المظاريف" reads fine, but a native speaker may prefer
  another word than "مظروف" for the budgeting sense.
- "تجاوز المخصص" (overspent) and "ترحيل" (rollover): finance wording that sounds formal. Check tone.
- Amounts are written without a currency noun ("مبلغ") on purpose so the text works for AE, SA and
  every other currency. Check it does not sound vague.
- Digits are shown as Latin 0-9 (the app formats with the device's number system, and the iOS
  simulator used Latin digits for `ar`). Decide whether Arabic-Indic digits (٠-٩) are wanted.
- The Latin brand and product words (Kuvert, iPhone, Face ID, CSV, Pro) sit inside right-to-left text.
  I added invisible direction marks after them where a full stop followed. A reader should look for
  punctuation that ends up on the wrong side.

### zh-Hant / zh-Hans
- "信封理財" / "信封理财" (envelope budgeting) as the product phrase. The common Taiwan phrase for the
  same idea may be "信封預算法" or "現金信封法". The description uses "現金分裝法" for cash stuffing,
  which I am least sure about.
- "待分配" (Ready to Assign), "結轉/结转" (rollover), "封存/归档" (archive), "收款對象/收款方" (payee).
- Hong Kong users may expect "戶口" and other HK words. Not covered.
- Placeholder examples: "全聯" (zh-Hant) and "永辉超市" (zh-Hans) are real supermarket chains used as
  an example payee. Replace if you prefer a neutral example.

### fr-CA
- "Cash stuffing" is kept in quotes in the description; there is no settled Quebec term. The French
  text leads with "budget par enveloppes".
- "À attribuer", "report" (rollover), "dépassé" (overspent), "bénéficiaire" (payee). "À découvert"
  was avoided on purpose because it means an overdrawn bank account.
- "Magasinage", "courriel" and "épicerie" are the Quebec words. "Metro" is used as an example payee.
- Punctuation (decided 2026-12-20): a non-breaking space before ":", as Quebec typography asks, and no
  space before "?" or "!". Nothing to choose here, only report a place that breaks it.

## Unsure store metadata

| Locale | Name | Subtitle | Keywords (bytes) | Notes |
|---|---|---|---|---|
| ar-SA | Kuvert: ميزانية المظاريف | بلا حساب بنكي ولا اشتراك | ادخار, مصروف, فواتير, راتب... (100) | Plain forms without diacritics; dialect words may do better in search. |
| zh-Hant | Kuvert 信封理財 | 預算記帳，不綁銀行免註冊 | 存錢, 現金, 帳單, 薪水... (89) | Subtitle holds "預算" and "記帳", so they are not repeated in the keywords. |
| zh-Hans | Kuvert 信封理财 | 预算记账，不绑银行免注册 | 存钱, 现金, 账单, 工资... (89) | Same idea as zh-Hant. |
| fr-CA | Kuvert : Budget enveloppes | Sans compte ni lien bancaire | méthode, épargne, dépenses... (98) | Check "méthode" (as in "méthode des enveloppes") is what people type. |
| en-GB | Kuvert: Envelope Budget | Cash Stuffing, No Bank Login | ... payday, savings (96) | "Petrol", "every pound a job". |
| en-AU | Kuvert: Envelope Budget | Cash Stuffing, No Bank Login | ... payday, groceries (96) | "Petrol". |
| en-CA | Kuvert: Envelope Budget | Cash Stuffing, No Bank Login | ... paycheque, paycheck (98) | Both spellings in the keywords. |

- The English variants copy en-US and change spelling only. Apple may also fall back to en-US for
  these storefronts, so they are optional. They exist so keywords can differ per country.
- Pro, founders and paywall text are not in any description (the paywall is not on this branch).
- Release notes are the 1.0.2 text (new languages, right-to-left Arabic, formats follow the region). They
  mention no Pro, paywall or price. Rewrite them for every later version.
- The app's name stays "Kuvert" in every language, with a translated descriptor after it.

## Before using any of it

Delete the `# DRAFT` line from all six files of a locale only after a native speaker has read it.
