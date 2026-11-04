// English resources, one JSON per namespace. CONTRACT (lead): namespaces are fixed; each
// namespace file is owned by one agent (see CLAUDE.md). German arrives in v1.1 (locales/de/).
import assign from './locales/en/assign.json';
import common from './locales/en/common.json';
import envelopes from './locales/en/envelopes.json';
import errors from './locales/en/errors.json';
import onboarding from './locales/en/onboarding.json';
import paywall from './locales/en/paywall.json';
import settings from './locales/en/settings.json';
import transactions from './locales/en/transactions.json';

export const NAMESPACES = [
  'common',
  'onboarding',
  'envelopes',
  'transactions',
  'assign',
  'settings',
  'paywall',
  'errors',
] as const;

export type Namespace = (typeof NAMESPACES)[number];

export const resources = {
  en: { common, onboarding, envelopes, transactions, assign, settings, paywall, errors },
} as const;

export const DEFAULT_NS = 'common' satisfies Namespace;
