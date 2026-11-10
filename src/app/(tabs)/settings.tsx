// Settings (SPEC §4.7).
import * as Application from 'expo-application';
import { router } from 'expo-router';
import * as StoreReview from 'expo-store-review';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Alert, Linking, View } from 'react-native';

import { currencyName } from '@/components/common';
import {
  AppText,
  Icon,
  IconTile,
  ListRow,
  ProBadge,
  Screen,
  ScreenHeader,
  SegmentedControl,
  SettingsSection,
  Spinner,
  SwitchRow,
} from '@/components/ui';
import { PRIVACY_POLICY_URL, SUPPORT_EMAIL, TERMS_OF_USE_URL } from '@/constants/app';
import { useAnalyticsConsent } from '@/hooks/use-analytics-consent';
import { useAppLock } from '@/hooks/use-app-lock';
import { useCsvExport } from '@/hooks/use-csv-export';
import { useDevControls } from '@/hooks/use-dev-controls';
import { useEntitlements } from '@/hooks/use-entitlements';
import { useEnvelopes } from '@/hooks/use-envelopes';
import { useArchivedEnvelopes } from '@/hooks/use-envelopes';
import { usePro } from '@/hooks/use-pro';
import { useReportError } from '@/hooks/use-report-error';
import { useCurrency } from '@/hooks/use-settings';
import { useT } from '@/hooks/use-t';
import { track } from '@/lib/analytics';
import { success } from '@/lib/haptics';
import { openPaywall, requirePro } from '@/lib/navigation/paywall';
import { getMockPurchaseBehavior, setMockPurchaseBehavior, type MockPurchaseBehavior } from '@/lib/purchases/mock';

const chevron = <Icon name="chevron-forward" size={18} color="textMuted" />;

export default function SettingsTab() {
  const t = useT();
  const pro = usePro();
  const { hasFeature, canCreateEnvelope } = useEntitlements();
  const activeEnvelopes = useEnvelopes();
  const currency = useCurrency();
  const lock = useAppLock();
  const csv = useCsvExport();
  const consent = useAnalyticsConsent();
  const archived = useArchivedEnvelopes();
  const { alertError, alertThrown } = useReportError();
  const [restoring, setRestoring] = useState(false);

  const lockLabel =
    lock.kind === 'touch_id' ? t('settings:lockRow.touchId') : lock.kind === 'passcode' ? t('settings:lockRow.passcode') : t('settings:lockRow.faceId');

  // Same free-plan check as home: the 11th envelope opens the paywall before the form.
  const openNewEnvelope = () => {
    if (canCreateEnvelope(activeEnvelopes.data?.length ?? 0)) {
      router.push({ pathname: '/envelope-new', params: { source: 'settings' } });
    } else {
      requirePro('unlimited_envelopes');
    }
  };

  const restore = async () => {
    if (restoring) return;
    setRestoring(true);
    try {
      const result = await pro.restore('settings');
      if (result.status === 'restored') {
        success();
        Alert.alert(t('settings:restore.successTitle'), t('settings:restore.successBody'));
      } else if (result.status === 'nothing_to_restore') {
        alertError('restore_nothing');
      } else {
        alertError(`purchase_${result.code}`);
      }
    } finally {
      setRestoring(false);
    }
  };

  const toggleLock = async () => {
    if (!hasFeature('face_id_lock')) {
      requirePro('face_id_lock');
      return;
    }
    try {
      const result = await lock.setEnabled(!lock.enabled);
      if (result === 'unavailable') alertError('face_id_unavailable');
      else if (result === 'failed') alertError('face_id_failed');
      else if (result === 'enabled') success();
    } catch (e) {
      alertThrown(e);
    }
  };

  const exportCsv = async () => {
    if (!hasFeature('csv_export')) {
      requirePro('csv_export');
      return;
    }
    const result = await csv.exportCsv();
    if (result.status === 'failed') alertError(result.code, result.error);
    else if (result.status === 'shared') success();
  };

  const contact = async () => {
    track({ name: 'contact_tap' });
    const version = `${Application.nativeApplicationVersion ?? '?'} (${Application.nativeBuildVersion ?? '?'})`;
    const url = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(t('settings:contact.subject', { version }))}`;
    try {
      await Linking.openURL(url);
    } catch (e) {
      alertError('mail_unavailable', e);
    }
  };

  const rate = async () => {
    try {
      if (await StoreReview.isAvailableAsync()) {
        track({ name: 'rate_prompt_shown', params: { trigger: 'settings' } });
        await StoreReview.requestReview();
        return;
      }
      const storeUrl = StoreReview.storeUrl();
      if (storeUrl !== null) await Linking.openURL(storeUrl);
      else alertError('link_failed');
    } catch (e) {
      alertError('link_failed', e);
    }
  };

  const openLink = async (kind: 'privacy' | 'terms') => {
    track(kind === 'privacy' ? { name: 'privacy_policy_open', params: { source: 'settings' } } : { name: 'terms_open', params: { source: 'settings' } });
    try {
      await WebBrowser.openBrowserAsync(kind === 'privacy' ? PRIVACY_POLICY_URL : TERMS_OF_USE_URL);
    } catch (e) {
      alertError('link_failed', e);
    }
  };

  const archivedCount = archived.data?.length ?? 0;

  return (
    <Screen screenName="settings" scroll>
      <ScreenHeader title={t('settings:title')} />

      <SettingsSection title={t('settings:sections.pro')}>
        {pro.isPro ? (
          <ListRow
            leading={<IconTile icon="crown" tone="primary" />}
            title={t('settings:pro.owned')}
            subtitle={t('settings:pro.ownedBody')}
            accessibilityLabel={`${t('settings:pro.owned')}. ${t('settings:pro.ownedBody')}`}
          />
        ) : (
          <ListRow
            leading={<IconTile icon="sparkles" tone="primary" />}
            title={t('settings:pro.upgrade')}
            subtitle={t('settings:pro.upgradeBody')}
            trailing={chevron}
            analyticsId="settings_pro_upgrade"
            onPress={() => openPaywall('settings')}
          />
        )}
        <ListRow
          divider
          leading={<IconTile icon="refresh-cw" />}
          title={t('settings:restore.title')}
          trailing={restoring ? <Spinner compact /> : undefined}
          analyticsId="settings_restore"
          accessibilityState={{ busy: restoring }}
          onPress={restore}
        />
      </SettingsSection>

      <SettingsSection title={t('settings:sections.budget')}>
        <ListRow
          leading={<IconTile icon="coins" />}
          title={t('settings:currency.title')}
          subtitle={`${currencyName(currency)} (${currency})`}
          trailing={chevron}
          analyticsId="settings_currency"
          onPress={() => router.push('/currency')}
        />
        <ListRow
          divider
          leading={<IconTile icon="archive" />}
          title={t('settings:archived.title')}
          subtitle={t('settings:archived.count', { count: archivedCount })}
          trailing={chevron}
          analyticsId="settings_archived"
          onPress={() => router.push('/archived')}
        />
        <ListRow
          divider
          leading={<IconTile icon="plus" />}
          title={t('settings:newEnvelope')}
          trailing={chevron}
          analyticsId="settings_new_envelope"
          onPress={openNewEnvelope}
        />
      </SettingsSection>

      <SettingsSection title={t('settings:sections.privacy')} footer={t('settings:analytics.footer')}>
        <SwitchRow
          icon="scan-face"
          title={lockLabel}
          hint={hasFeature('face_id_lock') ? t('settings:lockRow.hint') : undefined}
          badge={hasFeature('face_id_lock') ? undefined : <ProBadge label={t('common:pro')} locked />}
          accessibilityLabel={hasFeature('face_id_lock') ? lockLabel : `${lockLabel}, ${t('common:pro')}`}
          value={hasFeature('face_id_lock') && lock.enabled}
          onValueChange={() => void toggleLock()}
          analyticsId="settings_face_id"
        />
        <ListRow
          divider
          leading={<IconTile icon="file-down" />}
          title={t('settings:export.title')}
          subtitle={hasFeature('csv_export') ? t('settings:export.hint') : <ProBadge label={t('common:pro')} locked />}
          trailing={csv.exporting ? <Spinner compact /> : chevron}
          analyticsId="settings_export_csv"
          accessibilityLabel={hasFeature('csv_export') ? t('settings:export.title') : `${t('settings:export.title')}, ${t('common:pro')}`}
          accessibilityState={{ busy: csv.exporting }}
          onPress={() => void exportCsv()}
        />
        <SwitchRow
          divider
          icon="chart-bar"
          title={t('settings:analytics.title')}
          hint={t('settings:analytics.hint')}
          value={consent.enabled}
          onValueChange={(v) => void consent.setEnabled(v).catch(alertThrown)}
          analyticsId="settings_analytics"
        />
      </SettingsSection>

      <SettingsSection title={t('settings:sections.support')}>
        <ListRow
          leading={<IconTile icon="mail" />}
          title={t('settings:contact.title')}
          subtitle={SUPPORT_EMAIL}
          trailing={chevron}
          analyticsId="settings_contact"
          onPress={() => void contact()}
        />
        <ListRow divider leading={<IconTile icon="star" />} title={t('settings:rate')} trailing={chevron} analyticsId="settings_rate" onPress={() => void rate()} />
        <ListRow
          divider
          leading={<IconTile icon="shield-check" />}
          title={t('settings:privacyPolicy')}
          trailing={<Icon name="external-link" size={18} color="textMuted" />}
          analyticsId="settings_privacy"
          accessibilityRole="link"
          onPress={() => void openLink('privacy')}
        />
        <ListRow
          divider
          leading={<IconTile icon="file-text" />}
          title={t('settings:terms')}
          trailing={<Icon name="external-link" size={18} color="textMuted" />}
          analyticsId="settings_terms"
          accessibilityRole="link"
          onPress={() => void openLink('terms')}
        />
      </SettingsSection>

      {__DEV__ ? <DeveloperSection /> : null}

      <View className="items-center gap-1 pb-4">
        <AppText variant="caption" muted>
          {t('settings:version', {
            version: Application.nativeApplicationVersion ?? '–',
            build: Application.nativeBuildVersion ?? '–',
          })}
        </AppText>
        <AppText variant="caption" muted className="text-center">
          {t('settings:madeWith')}
        </AppText>
      </View>
    </Screen>
  );
}

/** __DEV__ only: reset, demo data, mock Pro, mock purchase behaviour, component gallery. */
function DeveloperSection() {
  const t = useT();
  const dev = useDevControls();
  const pro = usePro();
  const { alertThrown } = useReportError();
  const [purchaseBehavior, setPurchaseBehavior] = useState<MockPurchaseBehavior['purchase']>(getMockPurchaseBehavior().purchase);

  const reset = () =>
    Alert.alert(t('settings:dev.resetTitle'), t('settings:dev.resetBody'), [
      { text: t('common:actions.cancel'), style: 'cancel' },
      { text: t('settings:dev.reset'), style: 'destructive', onPress: () => void dev?.reset().catch(alertThrown) },
    ]);

  return (
    <SettingsSection title={t('settings:dev.title')}>
      <ListRow leading={<IconTile icon="trash" tone="danger" />} title={t('settings:dev.reset')} analyticsId="settings_dev_reset" onPress={reset} />
      <ListRow
        divider
        leading={<IconTile icon="sparkles" />}
        title={t('settings:dev.seed')}
        analyticsId="settings_dev_seed"
        onPress={() =>
          void dev
            ?.seedDemo()
            .then(() => success())
            .catch(alertThrown)
        }
      />
      {pro.setMockPro !== null ? (
        <SwitchRow
          divider
          icon="crown"
          title={t('settings:dev.mockPro')}
          value={pro.isPro}
          onValueChange={(v) => pro.setMockPro?.(v)}
          analyticsId="settings_dev_mock_pro"
        />
      ) : null}
      {pro.adapter === 'mock' ? (
        <View className="gap-2 py-3">
          <AppText variant="caption" muted>
            {t('settings:dev.purchaseBehavior')}
          </AppText>
          <SegmentedControl
            accessibilityLabel={t('settings:dev.purchaseBehavior')}
            value={purchaseBehavior}
            onChange={(v) => {
              setMockPurchaseBehavior({ purchase: v });
              setPurchaseBehavior(v);
            }}
            options={[
              { value: 'success', label: t('settings:dev.behaviorSuccess'), analyticsId: 'settings_dev_buy_success' },
              { value: 'cancel', label: t('settings:dev.behaviorCancel'), analyticsId: 'settings_dev_buy_cancel' },
              { value: 'fail', label: t('settings:dev.behaviorFail'), analyticsId: 'settings_dev_buy_fail' },
              { value: 'pending', label: t('settings:dev.behaviorPending'), analyticsId: 'settings_dev_buy_pending' },
            ]}
          />
        </View>
      ) : null}
      <ListRow
        divider
        leading={<IconTile icon="code" />}
        title={t('settings:dev.gallery')}
        trailing={chevron}
        analyticsId="settings_dev_gallery"
        onPress={() => router.push('/dev')}
      />
    </SettingsSection>
  );
}
