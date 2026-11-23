// Envelope detail (SPEC §4.5): balances for a month, Assign / Move money / Edit / Archive,
// this month's transactions, month navigation (same as home).
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, View } from 'react-native';

import { ErrorState, MoneyText, SkeletonRows } from '@/components/common';
import { MonthHeader } from '@/components/envelopes/MonthHeader';
import { TransactionRow } from '@/components/transactions/TransactionRow';
import { AppText, Badge, Button, Card, EmptyState, Fab, IconButton, ProgressBar, Screen, ScreenScroll } from '@/components/ui';
import { useBudgetMonth } from '@/hooks/use-budget';
import { useEnvelopeActions } from '@/hooks/use-envelopes';
import { useMoney } from '@/hooks/use-format-money';
import { useMonthNav } from '@/hooks/use-month-nav';
import { useReportError } from '@/hooks/use-report-error';
import { useT } from '@/hooks/use-t';
import { useTransactions } from '@/hooks/use-transactions';
import { track } from '@/lib/analytics';
import { canDelete } from '@/lib/budget';
import { success } from '@/lib/haptics';
import { isValidYearMonth } from '@/lib/time';

export default function EnvelopeDetail() {
  const params = useLocalSearchParams<{ id: string; month?: string }>();
  const id = typeof params.id === 'string' ? params.id : '';
  const t = useT();
  const money = useMoney();
  const monthNav = useMonthNav(typeof params.month === 'string' && isValidYearMonth(params.month) ? params.month : undefined);
  const { data: summary, budget, error, reload } = useBudgetMonth(monthNav.month);
  // Set while deleting: the data reloads before the screen has animated away, so don't flash
  // "not found" for the envelope that was just deleted.
  const [deleted, setDeleted] = useState(false);
  const monthTx = useTransactions(monthNav.month);
  const envelopeActions = useEnvelopeActions();
  const { alertThrown } = useReportError();

  const item = summary?.envelopes.find((e) => e.envelope.id === id);
  const transactions = useMemo(() => (monthTx.data ?? []).filter((tx) => tx.envelopeId === id), [monthTx.data, id]);
  const deletable = budget !== undefined && canDelete(budget, id).ok;

  const back = (
    <IconButton
      icon="chevron-back"
      variant="soft"
      color="primary"
      analyticsId="detail_back"
      accessibilityLabel={t('common:actions.back')}
      onPress={() => router.back()}
    />
  );

  if (summary === undefined || item === undefined) {
    return (
      <Screen screenName="envelope_detail">
        <View className="flex-row items-center">{back}</View>
        {deleted ? null : error !== null && summary === undefined ? (
          <ErrorState error={error} onRetry={reload} />
        ) : summary !== undefined ? (
          <ErrorState error={null} code="not_found" />
        ) : (
          <SkeletonRows count={3} />
        )}
      </Screen>
    );
  }

  const { envelope } = item;
  const goAssign = () =>
    router.push({ pathname: '/assign', params: { month: monthNav.month, source: 'envelope_detail', envelopeId: envelope.id } });
  const goMove = () => router.push({ pathname: '/move-money', params: { month: monthNav.month, source: 'envelope_detail', from: envelope.id } });
  const goCover = () =>
    router.push({
      pathname: '/move-money',
      params: { month: monthNav.month, source: 'overspent_badge', to: envelope.id, amount: String(-item.availableMinor) },
    });
  const goAddExpense = () => router.push({ pathname: '/transaction', params: { source: 'envelope_detail', envelopeId: envelope.id } });

  const confirmDelete = () => {
    Alert.alert(t('envelopes:detail.deleteConfirmTitle', { name: envelope.name }), t('envelopes:detail.deleteConfirmBody'), [
      { text: t('common:actions.cancel'), style: 'cancel' },
      {
        text: t('common:actions.delete'),
        style: 'destructive',
        onPress: async () => {
          setDeleted(true);
          try {
            await envelopeActions.delete(envelope.id);
            track({ name: 'envelope_archived_or_deleted' });
            success();
            router.back();
          } catch (e) {
            setDeleted(false);
            alertThrown(e);
          }
        },
      },
    ]);
  };

  const stat = (label: string, minor: number | null) => (
    <View className="min-w-[45%] flex-1 gap-0.5" accessible accessibilityLabel={`${label}, ${minor === null ? t('envelopes:detail.noTarget') : money.format(minor)}`}>
      <AppText variant="caption" muted>
        {label}
      </AppText>
      {minor === null ? (
        <AppText weight="semibold" muted>
          {t('envelopes:detail.noTarget')}
        </AppText>
      ) : (
        <MoneyText minor={minor} weight="semibold" />
      )}
    </View>
  );

  return (
    <Screen
      screenName="envelope_detail"
      overlay={<Fab analyticsId="detail_fab_add_expense" accessibilityLabel={t('envelopes:detail.addExpense')} onPress={goAddExpense} />}>
      <View className="gap-3">
        <View className="flex-row items-center gap-3">
          {back}
          <AppText variant="title" accessibilityRole="header" className="flex-1">
            {`${envelope.emoji} ${envelope.name}`}
          </AppText>
          <IconButton
            icon="pencil"
            variant="soft"
            color="primary"
            analyticsId="detail_edit"
            accessibilityLabel={t('envelopes:detail.edit')}
            onPress={() => router.push({ pathname: '/envelope-edit', params: { id: envelope.id } })}
          />
        </View>
        <MonthHeader nav={monthNav} analyticsPrefix="detail" />
      </View>
      <ScreenScroll>
        <Card className="gap-4">
          <View accessible accessibilityLabel={t('envelopes:availableA11y', { amount: money.format(item.availableMinor) })} className="gap-1">
            <AppText variant="callout" muted>
              {t('envelopes:detail.available')}
            </AppText>
            <MoneyText minor={item.availableMinor} variant="amount" dangerWhenNegative maxFontSizeMultiplier={1.3} />
          </View>
          <ProgressBar
            value={item.fill}
            tone={item.overspent ? 'danger' : 'primary'}
            accessibilityLabel={t('envelopes:fillA11y', { percent: Math.round(Math.min(1, Math.max(0, item.fill)) * 100) })}
          />
          {item.overspent ? (
            <View className="gap-2 rounded-md bg-danger-soft p-3">
              <Badge label={t('envelopes:overspent')} tone="danger" icon="alert" />
              <AppText variant="callout" tone="danger">
                {t('envelopes:detail.overspentBody', { amount: money.format(-item.availableMinor) })}
              </AppText>
              <Button title={t('envelopes:detail.cover')} size="sm" variant="danger" icon="arrow-left-right" analyticsId="detail_cover_overspent" onPress={goCover} />
            </View>
          ) : null}
          <View className="flex-row flex-wrap gap-x-4 gap-y-3">
            {stat(t('envelopes:detail.rollover'), item.rolloverMinor)}
            {stat(t('envelopes:detail.assigned'), item.assignedMinor)}
            {stat(t('envelopes:detail.spent'), item.spentMinor)}
            {stat(t('envelopes:detail.target'), item.targetMinor)}
          </View>
        </Card>
        <View className="flex-row flex-wrap gap-3">
          <View className="min-w-[140px] flex-1">
            <Button title={t('envelopes:assign')} icon="hand-coins" fullWidth analyticsId="detail_assign" onPress={goAssign} />
          </View>
          <View className="min-w-[140px] flex-1">
            <Button title={t('assign:modeMove')} icon="arrow-left-right" variant="secondary" fullWidth analyticsId="detail_move_money" onPress={goMove} />
          </View>
        </View>
        <View className="gap-2">
          <AppText variant="headline" accessibilityRole="header">
            {t('envelopes:detail.transactions')}
          </AppText>
          {monthTx.data === undefined && monthTx.error !== null ? (
            <ErrorState error={monthTx.error} onRetry={monthTx.reload} />
          ) : monthTx.data === undefined ? (
            <SkeletonRows count={2} />
          ) : transactions.length === 0 ? (
            <Card>
              <EmptyState icon="receipt" title={t('envelopes:detail.noTransactions')} body={t('envelopes:detail.noTransactionsBody')} />
            </Card>
          ) : (
            <Card className="py-1">
              {transactions.map((tx, index) => (
                <TransactionRow
                  key={tx.id}
                  transaction={tx}
                  envelope={envelope}
                  hideEnvelope
                  divider={index > 0}
                  analyticsId="detail_transaction_open"
                  onPress={() => router.push({ pathname: '/transaction', params: { id: tx.id, source: 'edit' } })}
                />
              ))}
            </Card>
          )}
        </View>
        <View className="gap-1">
          <Button
            title={t('envelopes:detail.archive')}
            icon="archive"
            variant="outline"
            fullWidth
            analyticsId="detail_archive"
            onPress={() => router.push({ pathname: '/envelope-archive', params: { id: envelope.id } })}
          />
          {deletable ? (
            <Button title={t('envelopes:detail.delete')} icon="trash" variant="danger-text" fullWidth analyticsId="detail_delete" onPress={confirmDelete} />
          ) : (
            <AppText variant="caption" muted className="px-1 text-center">
              {t('envelopes:detail.deleteUnavailable')}
            </AppText>
          )}
        </View>
      </ScreenScroll>
    </Screen>
  );
}
