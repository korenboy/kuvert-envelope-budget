// Transactions tab (SPEC §4.6): month sections newest first, filter chips, tap → edit sheet.
// Free plan (SPEC §5): only the current + 2 previous months; older months sit behind a Pro row.
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { SectionList, View } from 'react-native';

import { ErrorState, SkeletonRows } from '@/components/common';
import { TransactionRow } from '@/components/transactions/TransactionRow';
import { AppText, Card, Chip, EmptyState, Fab, IconTile, ListRow, ProBadge, Screen, ScreenHeader } from '@/components/ui';
import { useCurrentMonth } from '@/hooks/use-clock';
import { useEntitlements } from '@/hooks/use-entitlements';
import { useEnvelopes } from '@/hooks/use-envelopes';
import { useT } from '@/hooks/use-t';
import { useAllTransactions } from '@/hooks/use-transactions';
import { track, type TransactionFilter } from '@/lib/analytics';
import type { Envelope, Transaction } from '@/lib/data';
import { deviceLocaleTag } from '@/lib/i18n';
import { requirePro } from '@/lib/navigation/paywall';
import { formatMonthLabel, monthOf, monthsBetween } from '@/lib/time';

type Section = { month: string; title: string; data: Transaction[] };

export default function TransactionsTab() {
  const t = useT();
  const all = useAllTransactions();
  const envelopes = useEnvelopes({ includeArchived: true });
  const [filter, setFilter] = useState<TransactionFilter>('all');
  const currentMonth = useCurrentMonth();
  const { canViewMonth } = useEntitlements();

  const envelopeById = useMemo(() => new Map<string, Envelope>((envelopes.data ?? []).map((e) => [e.id, e])), [envelopes.data]);
  const { sections, hasLocked } = useMemo(() => {
    const list = (all.data ?? []).filter((tx) => filter === 'all' || tx.kind === filter);
    const out: Section[] = [];
    let locked = false;
    for (const tx of list) {
      const month = monthOf(tx.date);
      if (!canViewMonth(monthsBetween(month, currentMonth))) {
        locked = true;
        continue;
      }
      let section = out[out.length - 1];
      if (section === undefined || section.month !== month) {
        section = { month, title: formatMonthLabel(month, deviceLocaleTag()), data: [] };
        out.push(section);
      }
      section.data.push(tx);
    }
    return { sections: out, hasLocked: locked };
  }, [all.data, filter, canViewMonth, currentMonth]);

  const choose = (next: TransactionFilter) => {
    if (next === filter) return;
    setFilter(next);
    track({ name: 'transactions_filter', params: { filter: next } });
  };

  const openAdd = () => router.push({ pathname: '/transaction', params: { source: 'fab_transactions' } });

  const filters: { value: TransactionFilter; label: string }[] = [
    { value: 'all', label: t('transactions:filter.all') },
    { value: 'expense', label: t('transactions:filter.expense') },
    { value: 'income', label: t('transactions:filter.income') },
  ];

  const empty =
    all.data === undefined ? (
      all.error !== null ? (
        <ErrorState error={all.error} onRetry={all.reload} retryAnalyticsId="transactions_retry" />
      ) : (
        <SkeletonRows />
      )
    ) : (all.data.length === 0 ? (
      <EmptyState
        icon="receipt"
        title={t('transactions:empty.title')}
        body={t('transactions:empty.body')}
        action={{ label: t('transactions:add'), icon: 'plus', analyticsId: 'transactions_empty_add', onPress: openAdd }}
      />
    ) : (
      <EmptyState icon="search" title={t('transactions:empty.filteredTitle')} body={t('transactions:empty.filteredBody')} />
    ));

  return (
    <Screen
      screenName="transactions"
      overlay={<Fab analyticsId="transactions_fab_add" accessibilityLabel={t('transactions:add')} onPress={openAdd} />}>
      <View className="gap-3">
        <ScreenHeader title={t('transactions:title')} />
        <View accessibilityRole="radiogroup" accessibilityLabel={t('transactions:filter.label')} className="flex-row flex-wrap gap-2">
          {filters.map((f) => (
            <Chip
              key={f.value}
              role="radio"
              label={f.label}
              selected={filter === f.value}
              analyticsId={`transactions_filter_${f.value}`}
              onPress={() => choose(f.value)}
            />
          ))}
        </View>
      </View>
      <SectionList
        className="-mx-screen flex-1"
        contentContainerClassName="px-screen pb-28"
        sections={sections}
        keyExtractor={(tx) => tx.id}
        stickySectionHeadersEnabled={false}
        ListEmptyComponent={empty}
        ListFooterComponent={
          hasLocked ? (
            <Card className="mt-4">
              <ListRow
                leading={<IconTile icon="lock" />}
                title={t('transactions:olderLocked.title')}
                subtitle={<ProBadge label={t('common:pro')} locked />}
                analyticsId="transactions_older_locked"
                accessibilityLabel={`${t('transactions:olderLocked.title')}, ${t('common:pro')}`}
                accessibilityHint={t('transactions:olderLocked.hint')}
                onPress={() => requirePro('full_history')}
              />
            </Card>
          ) : undefined
        }
        renderSectionHeader={({ section }) => (
          <AppText variant="caption" weight="semibold" muted accessibilityRole="header" className="px-1 pb-2 pt-4 uppercase">
            {section.title}
          </AppText>
        )}
        renderItem={({ item, index, section }) => (
          <View
            className={`bg-surface px-card ${index === 0 ? 'rounded-t-lg pt-1' : ''} ${index === section.data.length - 1 ? 'rounded-b-lg pb-1' : ''}`}>
            <TransactionRow
              transaction={item}
              envelope={item.envelopeId !== null ? envelopeById.get(item.envelopeId) : undefined}
              divider={index > 0}
              analyticsId="transactions_open"
              onPress={() => router.push({ pathname: '/transaction', params: { id: item.id, source: 'edit' } })}
            />
          </View>
        )}
      />
    </Screen>
  );
}
