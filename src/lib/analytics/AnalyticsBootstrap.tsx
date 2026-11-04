// Applies the persisted analytics opt-out before the first event (events logged earlier are
// buffered by the client, then flushed or dropped), and keeps user properties (ANALYTICS §4)
// and Crashlytics keys (§2) current. Sits under DataProvider and ProProvider.
import Constants from 'expo-constants';
import { useEffect, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { useEnvelopes } from '@/hooks/use-envelopes';
import { usePro } from '@/hooks/use-pro';
import { useSettings } from '@/hooks/use-settings';
import { deviceLocaleTag } from '@/lib/i18n';

import { envelopeCountBucket } from './buckets';
import { collectionState, setCollectionEnabled, setCrashKeys, setUserProperties } from './index';

const extra = Constants.expoConfig?.extra as { appVariant?: unknown } | undefined;
const APP_VARIANT: 'development' | 'production' = extra?.appVariant === 'development' ? 'development' : 'production';
const ANALYTICS_BUILD: 'dev' | 'prod' = APP_VARIANT === 'development' || __DEV__ ? 'dev' : 'prod';

export function AnalyticsBootstrap({ children }: { children: ReactNode }) {
  const settings = useSettings();
  const { isPro, loading: proLoading } = usePro();
  const envelopes = useEnvelopes();
  const { i18n } = useTranslation();

  const analyticsEnabled = settings.data?.analyticsEnabled;
  const settingsFailed = settings.data === undefined && settings.error !== null;

  // Opt-out first. If the settings cannot be read at all, nothing is sent this run (privacy first).
  useEffect(() => {
    const wanted = analyticsEnabled ?? (settingsFailed ? false : undefined);
    if (wanted === undefined) return;
    const state = collectionState();
    if (state === 'pending' || (state === 'enabled') !== wanted) void setCollectionEnabled(wanted);
  }, [analyticsEnabled, settingsFailed]);

  useEffect(() => {
    setCrashKeys({ app_variant: APP_VARIANT, locale: deviceLocaleTag() });
    setUserProperties({ analytics_build: ANALYTICS_BUILD });
  }, []);

  useEffect(() => {
    if (proLoading) return;
    setUserProperties({ is_pro: isPro ? 'true' : 'false' });
    setCrashKeys({ is_pro: isPro });
  }, [isPro, proLoading]);

  const envelopeCount = envelopes.data?.length;
  useEffect(() => {
    if (envelopeCount === undefined) return;
    const bucket = envelopeCountBucket(envelopeCount);
    setUserProperties({ envelope_count_bucket: bucket });
    setCrashKeys({ envelope_count_bucket: bucket });
  }, [envelopeCount]);

  const currency = settings.data?.currency;
  const onboardingCompleted = settings.data?.onboardingCompleted;
  useEffect(() => {
    if (currency === undefined || onboardingCompleted === undefined) return;
    setUserProperties({
      currency: currency ?? 'none',
      onboarding_completed: onboardingCompleted ? 'true' : 'false',
    });
  }, [currency, onboardingCompleted]);

  const language = i18n.language;
  useEffect(() => {
    if (language) setUserProperties({ app_language: language });
  }, [language]);

  return <>{children}</>;
}
