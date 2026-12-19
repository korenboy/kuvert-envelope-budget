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
} as const;

export const DEFAULT_NS = 'common' satisfies Namespace;
