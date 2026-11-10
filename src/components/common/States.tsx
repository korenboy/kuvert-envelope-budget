import { useEffect, useRef } from 'react';
import { View } from 'react-native';

import { AppText, Button, Icon, SkeletonBlock, Spinner } from '@/components/ui';
import { useReportError } from '@/hooks/use-report-error';
import { SUPPORT_EMAIL } from '@/constants/app';
import { errorMessageKey, useT } from '@/hooks/use-t';
import { errorCodeOf, type AppErrorCode } from '@/lib/errors';

/** Full-area loading state. */
export function LoadingState() {
  const t = useT();
  return <Spinner label={t('common:loading')} />;
}

/** Skeleton rows while a list loads (decorative; the container is announced as busy). */
export function SkeletonRows({ count = 4 }: { count?: number }) {
  const t = useT();
  return (
    <View accessible accessibilityLabel={t('common:loading')} accessibilityState={{ busy: true }} className="gap-3">
      {Array.from({ length: count }, (_, i) => (
        <View key={i} className="flex-row items-center gap-3 rounded-lg bg-surface p-card">
          <SkeletonBlock className="h-10 w-10" />
          <View className="flex-1 gap-2">
            <SkeletonBlock className="h-4 w-1/2" />
            <SkeletonBlock className="h-[6px] w-full" />
          </View>
        </View>
      ))}
    </View>
  );
}

export type ErrorStateProps = {
  /** The thrown value (DataError → its code) or an explicit code. */
  error: unknown;
  code?: AppErrorCode;
  onRetry?: () => void;
  /** Stable analytics id of the retry button. */
  retryAnalyticsId?: string;
};

/**
 * A load error: icon, the `errors:<code>` message and "Try again". Records the error
 * (recordError) and logs error_shown once per error.
 */
const NOT_REPORTED = Symbol('not-reported');

export function ErrorState({ error, code, onRetry, retryAnalyticsId = 'error_retry' }: ErrorStateProps) {
  const t = useT();
  const { report } = useReportError();
  const resolved = code ?? errorCodeOf(error);
  // A sentinel no real error equals, so `error={null}` (with an explicit code) is reported too.
  const reported = useRef<unknown>(NOT_REPORTED);
  const message = t(errorMessageKey(resolved), { email: SUPPORT_EMAIL });

  useEffect(() => {
    if (reported.current === error) return;
    reported.current = error;
    report(resolved, error);
  }, [error, resolved, report]);

  return (
    <View accessibilityLiveRegion="polite" className="items-center gap-3 px-4 py-10">
      <View className="h-14 w-14 items-center justify-center rounded-full bg-danger-soft">
        <Icon name="alert" size={26} color="danger" />
      </View>
      <AppText className="text-center">{message}</AppText>
      {onRetry !== undefined ? (
        <Button title={t('common:actions.retry')} variant="outline" analyticsId={retryAnalyticsId} icon="refresh-cw" onPress={onRetry} />
      ) : null}
    </View>
  );
}
