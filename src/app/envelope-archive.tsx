// Archive envelope sheet (SPEC §3.9): an envelope with a non-zero balance must be emptied
// first; the sheet offers "Move the balance to…" and archives in one go. Params: id.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { EnvelopeSelect, type MoneyPlace } from '@/components/assign/EnvelopeSelect';
import { ErrorState, LoadingState, MoneyText } from '@/components/common';
import { AppText, Button, Card, IconTile, SheetScreen } from '@/components/ui';
import { useAssignmentActions } from '@/hooks/use-assignments';
import { useBudgetMonth } from '@/hooks/use-budget';
import { useCurrentMonth } from '@/hooks/use-clock';
import { useEnvelopeActions } from '@/hooks/use-envelopes';
import { useMoney } from '@/hooks/use-format-money';
import { useReportError } from '@/hooks/use-report-error';
import { useT } from '@/hooks/use-t';
import { track } from '@/lib/analytics';
import { amountBucket } from '@/lib/analytics/buckets';
import { canArchive, envelopeAllTimeAvailable } from '@/lib/budget';
import { success } from '@/lib/haptics';

export default function ArchiveEnvelopeSheet() {
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === 'string' ? params.id : '';
  const t = useT();
  const money = useMoney();
  const month = useCurrentMonth();
  const { data: summary, budget, error, reload } = useBudgetMonth(month);
  const envelopeActions = useEnvelopeActions();
  const assignmentActions = useAssignmentActions();
  const { report, alertThrown } = useReportError();
  const [target, setTarget] = useState<MoneyPlace | null>(null);
  const [targetError, setTargetError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);

  const close = () => router.back();
  const item = summary?.envelopes.find((e) => e.envelope.id === id);
  if (summary === undefined || budget === undefined || item === undefined) {
    return (
      <SheetScreen screenName="archive_envelope_sheet" title={t('envelopes:archive.title')} onClose={close} closeAnalyticsId="archive_close">
        {summary !== undefined ? <ErrorState error={null} code="not_found" /> : error !== null ? <ErrorState error={error} onRetry={reload} /> : <LoadingState />}
      </SheetScreen>
    );
  }

  const { envelope } = item;
  // All-time balance (includes money assigned to future months), as the repository checks it.
  const balance = envelopeAllTimeAvailable(budget, envelope.id);
  const hasBalance = !canArchive(budget, envelope.id).ok || balance !== 0;

  const archive = async () => {
    if (hasBalance && target === null) {
      setTargetError(report('envelope_required'));
      return;
    }
    setSaving(true);
    try {
      if (hasBalance && target !== null) {
        const amountMinor = Math.abs(balance);
        if (balance > 0) {
          if (target === 'rta') await assignmentActions.assign([{ envelopeId: envelope.id, month, amountMinor: -balance }]);
          else await assignmentActions.move({ fromEnvelopeId: envelope.id, toEnvelopeId: target, month, amountMinor });
        } else {
          // Overspent: cover the negative balance from the chosen envelope (or Ready to Assign).
          if (target === 'rta') await assignmentActions.assign([{ envelopeId: envelope.id, month, amountMinor }]);
          else await assignmentActions.move({ fromEnvelopeId: target, toEnvelopeId: envelope.id, month, amountMinor });
        }
        track({
          name: 'move_money',
          params: { source: 'archive_sheet', amount_bucket: amountBucket(money.major(amountMinor)), covered_overspend: balance < 0 },
        });
      }
      await envelopeActions.archive(envelope.id);
      track({ name: 'envelope_archive', params: { had_balance: hasBalance } });
      success();
      router.dismissTo('/');
    } catch (e) {
      alertThrown(e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <SheetScreen
      screenName="archive_envelope_sheet"
      title={t('envelopes:archive.title')}
      onClose={close}
      closeAnalyticsId="archive_close"
      footer={
        <Button
          title={hasBalance ? t('envelopes:archive.moveAndArchive') : t('envelopes:archive.confirm')}
          icon="archive"
          fullWidth
          elevated
          loading={saving}
          analyticsId={hasBalance ? 'archive_move_and_archive' : 'archive_confirm'}
          onPress={archive}
        />
      }>
      <Card tone="muted" className="flex-row items-center gap-3">
        <IconTile emoji={envelope.emoji} tone="accent" />
        <View className="flex-1 gap-0.5">
          <AppText weight="semibold">{envelope.name}</AppText>
          <MoneyText minor={balance} variant="caption" dangerWhenNegative tone="muted" />
        </View>
      </Card>
      <AppText>{t('envelopes:archive.body')}</AppText>
      {hasBalance ? (
        <View className="gap-3">
          <AppText weight="medium" tone={balance < 0 ? 'danger' : 'default'}>
            {balance > 0
              ? t('envelopes:archive.hasBalance', { amount: money.format(balance) })
              : t('envelopes:archive.overspent', { amount: money.format(-balance) })}
          </AppText>
          <EnvelopeSelect
            label={balance > 0 ? t('envelopes:archive.moveTo') : t('envelopes:archive.coverFrom')}
            value={target}
            onChange={(v) => {
              setTarget(v);
              setTargetError(undefined);
            }}
            items={summary.envelopes}
            rtaMinor={summary.readyToAssignMinor}
            exclude={[envelope.id]}
            screenName="archive_envelope_sheet"
            analyticsId="archive_target"
            errorText={targetError}
          />
        </View>
      ) : null}
    </SheetScreen>
  );
}
