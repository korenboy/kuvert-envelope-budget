// Owned by agent B. Every error shown to the user is a typed AppErrorCode: it is recorded in
// Crashlytics (recordError with the code) and logged as error_shown {code, screen_name}.
import { useCallback } from 'react';
import { Alert } from 'react-native';

import { useScreenNameResolver } from '@/components/ui/screen-context';
import { SUPPORT_EMAIL } from '@/constants/app';
import { recordError, track } from '@/lib/analytics';
import { errorCodeOf, type AppErrorCode } from '@/lib/errors';
import { warning } from '@/lib/haptics';

import { errorMessageKey, useT } from './use-t';

export function useReportError() {
  // Screens call this hook above their own ScreenNameProvider: resolve the name when reporting.
  const screenName = useScreenNameResolver();
  const t = useT();

  /** Records + logs the error and returns its translated message. */
  const report = useCallback(
    (code: AppErrorCode, error?: unknown): string => {
      recordError(error ?? new Error(code), code);
      track({ name: 'error_shown', params: { code, screen_name: screenName() } });
      return t(errorMessageKey(code), { email: SUPPORT_EMAIL });
    },
    [screenName, t],
  );

  /** Reports a thrown value (DataError → its code, else 'unknown') and returns the message. */
  const reportThrown = useCallback((error: unknown): string => report(errorCodeOf(error), error), [report]);

  /** Reports and shows the message in a native alert. */
  const alertError = useCallback(
    (code: AppErrorCode, error?: unknown) => {
      const message = report(code, error);
      warning();
      Alert.alert(t('common:errorTitle'), message, [{ text: t('common:actions.ok') }]);
    },
    [report, t],
  );

  const alertThrown = useCallback((error: unknown) => alertError(errorCodeOf(error), error), [alertError]);

  return { report, reportThrown, alertError, alertThrown };
}
