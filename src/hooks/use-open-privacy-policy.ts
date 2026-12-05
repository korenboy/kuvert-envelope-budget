// Opens the Privacy Policy page in the in-app browser. Shared by Settings and the consent screen
// so the URL and the opening mechanism live in one place. Not an analytics event; a failure is
// reported like any other user-visible error (consent-gated).
import * as WebBrowser from 'expo-web-browser';
import { useCallback } from 'react';

import { PRIVACY_POLICY_URL } from '@/constants/app';

import { useReportError } from './use-report-error';

export function useOpenPrivacyPolicy(): () => Promise<void> {
  const { alertError } = useReportError();
  return useCallback(async () => {
    try {
      await WebBrowser.openBrowserAsync(PRIVACY_POLICY_URL);
    } catch (e) {
      alertError('link_failed', e);
    }
  }, [alertError]);
}
