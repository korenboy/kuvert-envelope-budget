// Owned by agent A. Transactions, payee suggestions and writes.
import { useCallback } from 'react';

import type { Id, Transaction, TransactionRepository, YearMonth } from '@/lib/data';
import { useData } from '@/lib/data/DataProvider';

import { useAsyncData, type AsyncState } from './use-async-data';

export function useTransactions(month: YearMonth): AsyncState<Transaction[]> {
  const { transactions } = useData();
  return useAsyncData(() => transactions.listByMonth(month), ['transactions'], [transactions, month]);
}

/** Every transaction, newest first (Transactions tab month sections, CSV export). */
export function useAllTransactions(): AsyncState<Transaction[]> {
  const { transactions } = useData();
  return useAsyncData(() => transactions.listAll(), ['transactions'], [transactions]);
}

export function useTransaction(id: Id | undefined): AsyncState<Transaction | null> {
  const { transactions } = useData();
  return useAsyncData(async () => (id ? transactions.get(id) : null), ['transactions'], [transactions, id]);
}

/** Recent payees (autocomplete) and recent envelope ids (picker order). */
export function useTransactionSuggestions(): AsyncState<{ payees: string[]; envelopeIds: Id[] }> {
  const { transactions } = useData();
  return useAsyncData(
    async () => ({
      payees: await transactions.recentPayees(50),
      envelopeIds: await transactions.recentEnvelopeIds(10),
    }),
    ['transactions'],
    [transactions],
  );
}

/** Envelope learned for a payee (payee_rules), or null. */
export function usePayeeLookup(): (payee: string) => Promise<Id | null> {
  const { payeeRules } = useData();
  return useCallback((payee: string) => payeeRules.lookup(payee), [payeeRules]);
}

export function useTransactionActions(): TransactionRepository {
  return useData().transactions;
}
