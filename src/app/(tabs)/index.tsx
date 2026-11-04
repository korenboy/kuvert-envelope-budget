// Envelopes home (SPEC §4.2).
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { ErrorState, SkeletonRows } from '@/components/common';
import { EnvelopeRow } from '@/components/envelopes/EnvelopeRow';
import { MonthHeader } from '@/components/envelopes/MonthHeader';
import { ReadyToAssignCard } from '@/components/envelopes/ReadyToAssignCard';
import { UpsellBanner } from '@/components/envelopes/UpsellBanner';
import { AppText, Button, Card, EmptyState, Fab, IconTile, ListRow, Screen, ScreenScroll, useListMotion } from '@/components/ui';
import { useBudgetMonth } from '@/hooks/use-budget';
import { useEntitlements } from '@/hooks/use-entitlements';
import { useEnvelopeActions } from '@/hooks/use-envelopes';
import { useMonthGate } from '@/hooks/use-month-gate';
import { useOncePerKey } from '@/hooks/use-once';
import { useReportError } from '@/hooks/use-report-error';
import { useT } from '@/hooks/use-t';
import { track } from '@/lib/analytics';
import type { EnvelopeMonth } from '@/lib/budget';
import type { Id } from '@/lib/data';
import { canCreateEnvelope, FREE_ENVELOPE_LIMIT } from '@/lib/entitlements';
import { success } from '@/lib/haptics';
import { requirePro } from '@/lib/navigation/paywall';

/** Free users see the upsell banner from this many active envelopes. */
const BANNER_FROM = 8;

export default function EnvelopesHome() {
  const t = useT();
  const gate = useMonthGate();
  const { data: summary, error, reload } = useBudgetMonth(gate.month);
  const { isPro } = useEntitlements();
  const envelopeActions = useEnvelopeActions();
  const { alertThrown } = useReportError();
  const listMotion = useListMotion();
  const [order, setOrder] = useState<Id[] | null>(null);
  const [savingOrder, setSavingOrder] = useState(false);

  const envelopes = summary?.envelopes ?? [];
  const activeCount = envelopes.length;
  const editing = order !== null;

  const ordered: EnvelopeMonth[] = useMemo(() => {
    if (order === null) return envelopes;
    const byId = new Map(envelopes.map((e) => [e.envelope.id, e]));
    return order.map((id) => byId.get(id)).filter((e): e is EnvelopeMonth => e !== undefined);
  }, [envelopes, order]);

  useOncePerKey(`overspent:${gate.month}`, summary !== undefined && summary.month === gate.month && summary.overspentCount > 0, () =>
    track({ name: 'overspent_visible', params: { count: summary?.overspentCount ?? 0 } }),
  );
  useOncePerKey(`rta:${gate.month}`, summary !== undefined && summary.month === gate.month && summary.readyToAssignMinor < 0, () =>
    track({ name: 'rta_negative_visible' }),
  );

  const openNewEnvelope = () => {
    if (canCreateEnvelope({ isPro }, activeCount)) router.push({ pathname: '/envelope-new', params: { source: 'home' } });
    else requirePro('unlimited_envelopes');
  };

  const openAddTransaction = () => {
    router.push({ pathname: '/transaction', params: { source: 'fab_home' } });
  };

  const move = (index: number, delta: -1 | 1) => {
    setOrder((current) => {
      if (current === null) return current;
      const next = [...current];
      const target = index + delta;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const finishEditing = async () => {
    if (order === null) return;
    const changed = order.some((id, i) => envelopes[i]?.envelope.id !== id);
    if (!changed) {
      setOrder(null);
      return;
    }
    setSavingOrder(true);
    try {
      await envelopeActions.reorder(order);
      track({ name: 'envelope_reorder' });
      success();
      setOrder(null);
    } catch (e) {
      alertThrown(e);
    } finally {
      setSavingOrder(false);
    }
  };

  const header = (
    <View className="gap-3">
      <View className="min-h-[44px] flex-row items-center gap-3">
        <AppText variant="display" accessibilityRole="header" className="flex-1">
          {t('envelopes:title')}
        </AppText>
        {activeCount > 1 ? (
          editing ? (
            <Button title={t('common:actions.done')} size="sm" analyticsId="home_reorder_done" loading={savingOrder} onPress={finishEditing} />
          ) : (
            <Button
              title={t('common:actions.edit')}
              size="sm"
              variant="ghost"
              analyticsId="home_reorder_start"
              accessibilityLabel={t('envelopes:reorderStart')}
              onPress={() => setOrder(envelopes.map((e) => e.envelope.id))}
            />
          )
        ) : null}
      </View>
      {editing ? null : <MonthHeader gate={gate} analyticsPrefix="home" />}
    </View>
  );

  let body;
  if (summary === undefined && error !== null) {
    body = <ErrorState error={error} onRetry={reload} retryAnalyticsId="home_retry" />;
  } else if (summary === undefined) {
    body = (
      <View className="gap-section">
        <View className="h-40 rounded-lg bg-primary-soft" />
        <SkeletonRows />
      </View>
    );
  } else {
    body = (
      <>
        {editing ? (
          <AppText muted>{t('envelopes:reorderIntro')}</AppText>
        ) : (
          <ReadyToAssignCard
            amountMinor={summary.readyToAssignMinor}
            onAssign={() => router.push({ pathname: '/assign', params: { month: gate.month, source: 'home_card' } })}
          />
        )}
        {!editing && !isPro && activeCount >= BANNER_FROM ? <UpsellBanner activeCount={activeCount} /> : null}
        {activeCount === 0 ? (
          <Card>
            <EmptyState
              icon="envelopes"
              title={t('envelopes:empty.title')}
              body={t('envelopes:empty.body')}
              action={{ label: t('envelopes:newEnvelope'), icon: 'plus', analyticsId: 'home_empty_new_envelope', onPress: openNewEnvelope }}
            />
          </Card>
        ) : (
          <Card className="py-1">
            {ordered.map((item, index) => (
              <Animated.View key={item.envelope.id} {...listMotion}>
                <EnvelopeRow
                  item={item}
                  divider={index > 0}
                  onPress={() => router.push({ pathname: '/envelope/[id]', params: { id: item.envelope.id, month: gate.month } })}
                  reorder={
                    editing
                      ? {
                          canMoveUp: index > 0,
                          canMoveDown: index < ordered.length - 1,
                          onMoveUp: () => move(index, -1),
                          onMoveDown: () => move(index, 1),
                        }
                      : undefined
                  }
                />
              </Animated.View>
            ))}
            {editing ? null : (
              <ListRow
                divider
                leading={<IconTile icon="plus" tone="primary" />}
                title={t('envelopes:newEnvelope')}
                titleTone="primary"
                subtitle={isPro ? undefined : t('envelopes:freeCount', { count: activeCount, limit: FREE_ENVELOPE_LIMIT })}
                analyticsId="home_new_envelope"
                onPress={openNewEnvelope}
              />
            )}
          </Card>
        )}
      </>
    );
  }

  return (
    <Screen
      screenName="envelopes"
      overlay={
        editing ? null : <Fab analyticsId="home_fab_add_transaction" accessibilityLabel={t('transactions:add')} onPress={openAddTransaction} />
      }>
      {header}
      <ScreenScroll>{body}</ScreenScroll>
    </Screen>
  );
}
