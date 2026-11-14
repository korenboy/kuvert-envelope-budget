// Transactions tab (SPEC §4.6): month sections newest first, filter chips, tap → edit sheet.
// Scrolling to a transaction more than 2 months old logs feature_used {history_over_2_months}
// once per visit (ANALYTICS §3.5).
import { router } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { SectionList, View, type SectionListProps } from 'react-native';

import { ErrorState, SkeletonRows } from '@/components/common';
import { TransactionRow } from '@/components/transactions/TransactionRow';
import { AppText, Chip, EmptyState, Fab, Screen, ScreenHeader } from '@/components/ui';
import { useCurrentMonth } from '@/hooks/use-clock';
import { useEnvelopes } from '@/hooks/use-envelopes';
import { useT } from '@/hooks/use-t';
import { useAllTransactions } from '@/hooks/use-transactions';
import { isHistoryOverThreshold, track, type TransactionFilter } from '@/lib/analytics';
import type { Envelope, Transaction } from '@/lib/data';
import { deviceLocaleTag } from '@/lib/i18n';
import { formatMonthLabel, monthOf, monthsBetween } from '@/lib/time';

type Section = { month: string; title: string; data: Transaction[] };
type ViewableItemsChanged = NonNullable<SectionListProps<Transaction, Section>['onViewableItemsChanged']>;

export default function TransactionsTab() {
  const t = useT();
  const all = useAllTransactions();
  const envelopes = useEnvelopes({ includeArchived: true });
  const [filter, setFilter] = useState<TransactionFilter>('all');
  const currentMonth = useCurrentMonth();

  // SectionList needs a stable onViewableItemsChanged: read the current month through a ref.
  const currentMonthRef = useRef(currentMonth);
  currentMonthRef.current = currentMonth;
  const oldHistorySeen = useRef(false);
  const onViewableItemsChanged = useCallback<ViewableItemsChanged>(({ viewableItems }) => {
    if (oldHistorySeen.current) return;
    // Section headers are viewable tokens too: only rows carry a transaction.
    const old = viewableItems.some((v) => {
      const tx = v.item as Partial<Transaction> | null | undefined;
      return typeof tx?.date === 'string' && isHistoryOverThreshold(-monthsBetween(monthOf(tx.date), currentMonthRef.current));
    });
    if (!old) return;
    oldHistorySeen.current = true;
    track({ name: 'feature_used', params: { feature: 'history_over_2_months' } });
  }, []);

  const envelopeById = useMemo(() => new Map<string, Envelope>((envelopes.data ?? []).map((e) => [e.id, e])), [envelopes.data]);
  const sections = useMemo(() => {
    const list = (all.data ?? []).filter((tx) => filter === 'all' || tx.kind === filter);
    const out: Section[] = [];
    for (const tx of list) {
      const month = monthOf(tx.date);
      let section = out[out.length - 1];
      if (section === undefined || section.month !== month) {
        section = { month, title: formatMonthLabel(month, deviceLocaleTag()), data: [] };
        out.push(section);
      }
      section.data.push(tx);
    }
    return out;
  }, [all.data, filter]);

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
        onViewableItemsChanged={onViewableItemsChanged}
        ListEmptyComponent={empty}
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
