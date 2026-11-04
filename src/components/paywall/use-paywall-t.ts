// Translate function for the paywall: keys are written with their namespace
// (`t('paywall:title')`, `t('errors:purchase_network')`).
import { useTranslation } from 'react-i18next';

const PAYWALL_NAMESPACES = ['paywall', 'errors', 'common'] as const;

export function usePaywallT() {
  return useTranslation(PAYWALL_NAMESPACES).t;
}
