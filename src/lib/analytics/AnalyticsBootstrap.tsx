// Applies the persisted analytics consent before the first event (events logged earlier are
// buffered by the client, then flushed for "accepted" or dropped otherwise), sends app_opened once
// per launch, and keeps the Crashlytics keys (§2) current. Sits under DataProvider.
import Constants from 'expo-constants';
import { useEffect, useRef, type ReactNode } from 'react';

import { useEnvelopes } from '@/hooks/use-envelopes';
import { useSettings } from '@/hooks/use-settings';
import { deviceLocaleTag } from '@/lib/i18n';

import { envelopeCountBucket } from './buckets';
import { collectionState, setCollectionEnabled, setCrashKeys, track } from './index';

const extra = Constants.expoConfig?.extra as { appVariant?: unknown } | undefined;
const APP_VARIANT: 'development' | 'production' = extra?.appVariant === 'development' ? 'development' : 'production';

export function AnalyticsBootstrap({ children }: { children: ReactNode }) {
  const settings = useSettings();
  const envelopes = useEnvelopes();

  const consent = settings.data?.analyticsConsent;
  const settingsFailed = settings.data === undefined && settings.error !== null;

  // Consent first. Only "accepted" enables collection; "unset" and "declined" disable it (which
  // also drops the buffered startup events). Settings unreadable = nothing is sent this run.
  useEffect(() => {
    const wanted = consent === undefined ? (settingsFailed ? false : undefined) : consent === 'accepted';
    if (wanted === undefined) return;
    const state = collectionState();
    if (state === 'pending' || (state === 'enabled') !== wanted) void setCollectionEnabled(wanted);
  }, [consent, settingsFailed]);

  useEffect(() => {
    setCrashKeys({ app_variant: APP_VARIANT, locale: deviceLocaleTag() });
  }, []);

  const envelopeCount = envelopes.data?.length;
  const appOpenedSent = useRef(false);
  useEffect(() => {
    if (envelopeCount === undefined) return;
    const bucket = envelopeCountBucket(envelopeCount);
    setCrashKeys({ envelope_count_bucket: bucket });
    if (appOpenedSent.current) return;
    appOpenedSent.current = true;
    track({ name: 'app_opened', params: { envelope_count_bucket: bucket } });
  }, [envelopeCount]);

  return <>{children}</>;
}
