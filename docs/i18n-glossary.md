# Translation glossary (DRAFT, owner review)

One fixed translation per term and language. Use exactly these words in the app, the store listing and
the site; do not mix synonyms. English is the source. **"Kuvert" is never translated or transliterated**
(also not in Arabic or Chinese script). "iPhone", "Face ID", "Touch ID", "CSV" and "Pro" stay in Latin script.

Locales: `ar` (Modern Standard Arabic, right to left), `zh-Hant` (Traditional, Taiwan wording),
`zh-Hans` (Simplified, mainland wording), `fr-CA` (Canadian French, formal "vous").
Status: written by Claude, NOT checked by a native speaker (see `store/metadata/REVIEW.md`).

| English | ar | zh-Hant | zh-Hans | fr-CA |
|---|---|---|---|---|
| envelope | مظروف (pl. مظاريف) | 信封 | 信封 | enveloppe |
| budget | ميزانية | 預算 | 预算 | budget |
| assign (money to an envelope) | تخصيص | 分配 | 分配 | attribuer |
| Ready to Assign | جاهز للتخصيص | 待分配 | 待分配 | À attribuer |
| move money | نقل الأموال | 轉移資金 | 转移资金 | transférer de l'argent |
| rollover (leftover carried to next month) | ترحيل | 結轉 | 结转 | report |
| income | دخل | 收入 | 收入 | revenu |
| spending / expense | إنفاق / مصروف | 支出 | 支出 | dépense |
| target (monthly) | هدف | 目標 | 目标 | objectif |
| overspent | تجاوز المخصص | 超支 | 超支 | dépassé |
| archive | أرشفة | 封存 | 归档 | archiver |
| payee | المستفيد | 收款對象 | 收款方 | bénéficiaire |
| Pro (paid tier, v1.1) | Pro | Pro | Pro | Pro |
| founders (v1.0 installs keeping free features) | المستخدمون المؤسسون | 創始用戶 | 创始用户 | membres fondateurs |

fr-CA: never "à découvert" for an envelope (that is a bank-account term); short badge: "Dépassé".

Notes
- Arabic uses six plural forms (`_zero`, `_one`, `_two`, `_few`, `_many`, `_other`); Chinese only `_other`;
  French `_one`, `_many`, `_other`. Numbers and money come from `Intl`, never typed into a string.
- Chinese: no spaces between Chinese text and numbers is fine; keep full-width punctuation (，。：) in
  sentences, `…` stays `…`.
- fr-CA: a non-breaking space (U+00A0) before `:` (owner decision, 2026-12-20; a test enforces it). No space before `?` `!` `;` (Canadian usage). In code, never build a label with a literal ": "; use `joinClauses` or a translated string.
- Pro and founders appear only on `develop/v1.1` (paywall). They are fixed here so that the paywall
  strings follow this table when that branch is merged.
