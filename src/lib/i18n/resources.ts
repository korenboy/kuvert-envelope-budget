// Translation resources, one JSON per namespace and language: locales/<language>/<ns>.json.
// English is the source: every other language must have the same keys (checked by
// src/__checks__/i18n-locales.test.ts). To add a language: docs/I18N.md.
import assign from './locales/en/assign.json';
import common from './locales/en/common.json';
import envelopes from './locales/en/envelopes.json';
import errors from './locales/en/errors.json';
import onboarding from './locales/en/onboarding.json';
import settings from './locales/en/settings.json';
import transactions from './locales/en/transactions.json';
import ar_assign from './locales/ar/assign.json';
import ar_common from './locales/ar/common.json';
import ar_envelopes from './locales/ar/envelopes.json';
import ar_errors from './locales/ar/errors.json';
import ar_onboarding from './locales/ar/onboarding.json';
import ar_settings from './locales/ar/settings.json';
import ar_transactions from './locales/ar/transactions.json';
import zhHant_assign from './locales/zh-Hant/assign.json';
import zhHant_common from './locales/zh-Hant/common.json';
import zhHant_envelopes from './locales/zh-Hant/envelopes.json';
import zhHant_errors from './locales/zh-Hant/errors.json';
import zhHant_onboarding from './locales/zh-Hant/onboarding.json';
import zhHant_settings from './locales/zh-Hant/settings.json';
import zhHant_transactions from './locales/zh-Hant/transactions.json';
import zhHans_assign from './locales/zh-Hans/assign.json';
import zhHans_common from './locales/zh-Hans/common.json';
import zhHans_envelopes from './locales/zh-Hans/envelopes.json';
import zhHans_errors from './locales/zh-Hans/errors.json';
import zhHans_onboarding from './locales/zh-Hans/onboarding.json';
import zhHans_settings from './locales/zh-Hans/settings.json';
import zhHans_transactions from './locales/zh-Hans/transactions.json';
import frCA_assign from './locales/fr-CA/assign.json';
import frCA_common from './locales/fr-CA/common.json';
import frCA_envelopes from './locales/fr-CA/envelopes.json';
import frCA_errors from './locales/fr-CA/errors.json';
import frCA_onboarding from './locales/fr-CA/onboarding.json';
import frCA_settings from './locales/fr-CA/settings.json';
import frCA_transactions from './locales/fr-CA/transactions.json';

export const NAMESPACES = [
  'common',
  'onboarding',
  'envelopes',
  'transactions',
  'assign',
  'settings',
  'errors',
] as const;

export type Namespace = (typeof NAMESPACES)[number];

// One entry per shipped language; the keys must equal SUPPORTED_LANGUAGES (languages.ts).
export const resources = {
  en: { common, onboarding, envelopes, transactions, assign, settings, errors },
  ar: { common: ar_common, onboarding: ar_onboarding, envelopes: ar_envelopes, transactions: ar_transactions, assign: ar_assign, settings: ar_settings, errors: ar_errors },
  'zh-Hant': { common: zhHant_common, onboarding: zhHant_onboarding, envelopes: zhHant_envelopes, transactions: zhHant_transactions, assign: zhHant_assign, settings: zhHant_settings, errors: zhHant_errors },
  'zh-Hans': { common: zhHans_common, onboarding: zhHans_onboarding, envelopes: zhHans_envelopes, transactions: zhHans_transactions, assign: zhHans_assign, settings: zhHans_settings, errors: zhHans_errors },
  'fr-CA': { common: frCA_common, onboarding: frCA_onboarding, envelopes: frCA_envelopes, transactions: frCA_transactions, assign: frCA_assign, settings: frCA_settings, errors: frCA_errors },
} as const;

export const DEFAULT_NS = 'common' satisfies Namespace;
