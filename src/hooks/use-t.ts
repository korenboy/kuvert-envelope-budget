// Owned by agent B. The translate function for UI code. Every key is written with its
// namespace (`t('envelopes:title')`) so the i18n coverage test can map it to a file.
import { useTranslation } from 'react-i18next';

import type { AppErrorCode } from '@/lib/errors';

const UI_NAMESPACES = ['common', 'onboarding', 'envelopes', 'transactions', 'assign', 'settings', 'errors'] as const;

export function useT() {
  return useTranslation(UI_NAMESPACES).t;
}

/** The i18n key of an error code (`errors:<code>`); every AppErrorCode has one. */
export function errorMessageKey(code: AppErrorCode): `errors:${AppErrorCode}` {
  return `errors:${code}`;
}
