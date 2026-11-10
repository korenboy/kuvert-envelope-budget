// Add / Edit Transaction sheet (SPEC §4.3). Params: id (edit), source, envelopeId, kind.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, View } from 'react-native';

import { MONEY_ERROR_CODES } from '@/components/assign/money-errors';
import { AmountField, ErrorState, LoadingState } from '@/components/common';
import { DateField } from '@/components/transactions/DateField';
import { EnvelopePicker } from '@/components/transactions/EnvelopePicker';
import { PayeeField } from '@/components/transactions/PayeeField';
import { AppText, Button, SegmentedControl, SheetScreen, TextField } from '@/components/ui';
import { useBudgetMonth } from '@/hooks/use-budget';
import { useToday } from '@/hooks/use-clock';
import { useMoney } from '@/hooks/use-format-money';
import { useReportError } from '@/hooks/use-report-error';
import { useReviewPrompt } from '@/hooks/use-review-prompt';
import { useT } from '@/hooks/use-t';
import { useAllTransactions, usePayeeLookup, useTransaction, useTransactionActions, useTransactionSuggestions } from '@/hooks/use-transactions';
import { track, type TransactionSheetSource } from '@/lib/analytics';
import { amountBucket } from '@/lib/analytics/buckets';
import type { EnvelopeMonth } from '@/lib/budget';
import { MAX_NOTE_LENGTH, type Id, type LocalDate, type Transaction, type TransactionKind } from '@/lib/data';
import { success } from '@/lib/haptics';
import { monthOf } from '@/lib/time';

const SOURCES: readonly TransactionSheetSource[] = ['fab_home', 'fab_transactions', 'envelope_detail', 'edit'];

type Params = { id?: string; source?: string; envelopeId?: string; kind?: string };

export default function TransactionSheet() {
  const params = useLocalSearchParams<Params>();
  const id = typeof params.id === 'string' && params.id !== '' ? params.id : undefined;
  const existing = useTransaction(id);
  const t = useT();
  // Last loaded transaction: after Delete the data reloads to null while the sheet is still
  // closing; keep showing the form instead of flashing "not found".
  const [lastSeen, setLastSeen] = useState<Transaction | null>(null);
  if (existing.data != null && existing.data !== lastSeen) setLastSeen(existing.data);

  if (id !== undefined && existing.data === undefined) {
    return (
      <SheetScreen screenName="edit_transaction_sheet" title={t('transactions:editTitle')} onClose={() => router.back()} closeAnalyticsId="transaction_close">
        {existing.error !== null ? <ErrorState error={existing.error} onRetry={existing.reload} /> : <LoadingState />}
      </SheetScreen>
    );
  }
  if (id !== undefined && existing.data === null && lastSeen !== null) {
    return <TransactionForm params={params} existing={lastSeen} />;
  }
  if (id !== undefined && existing.data === null) {
    return (
      <SheetScreen screenName="edit_transaction_sheet" title={t('transactions:editTitle')} onClose={() => router.back()} closeAnalyticsId="transaction_close">
        <ErrorState error={null} code="not_found" />
      </SheetScreen>
    );
  }
  return <TransactionForm params={params} existing={existing.data ?? null} />;
}

type FormProps = {
  params: Params;
  existing: Transaction | null;
};

function TransactionForm({ params, existing }: FormProps) {
  const t = useT();
  const today = useToday();
  const money = useMoney();
  const actions = useTransactionActions();
  const suggestions = useTransactionSuggestions();
  const allTransactions = useAllTransactions();
  const lookupPayee = usePayeeLookup();
  const promptReview = useReviewPrompt();
  const { report, alertThrown } = useReportError();

  const editing = existing !== null;
  const source: TransactionSheetSource = editing
    ? 'edit'
    : SOURCES.includes(params.source as TransactionSheetSource)
      ? (params.source as TransactionSheetSource)
      : 'fab_home';

  const [kind, setKind] = useState<TransactionKind>(existing?.kind ?? (params.kind === 'income' ? 'income' : 'expense'));
  const [amountText, setAmountText] = useState(existing ? money.toInput(existing.amountMinor) : '');
  const [envelopeId, setEnvelopeId] = useState<Id | null>(existing?.envelopeId ?? (params.envelopeId || null));
  const [payee, setPayee] = useState(existing?.payee ?? '');
  const [note, setNote] = useState(existing?.note ?? '');
  const [date, setDate] = useState<LocalDate>(existing?.date ?? today);
  const [amountError, setAmountError] = useState<string | undefined>();
  const [envelopeError, setEnvelopeError] = useState<string | undefined>();
  const [autoSelectedId, setAutoSelectedId] = useState<Id | null>(null);
  const [saving, setSaving] = useState(false);
  const manualEnvelope = useRef(existing !== null || Boolean(params.envelopeId));
  const openedAt = useRef(Date.now());
  const finished = useRef(false);
  const amountTextRef = useRef(amountText);
  amountTextRef.current = amountText;

  const { data: summary } = useBudgetMonth(monthOf(date));

  // transaction_sheet_open on mount; transaction_sheet_abandon when closed without saving.
  useEffect(() => {
    track({ name: 'transaction_sheet_open', params: { source } });
    return () => {
      if (!finished.current) {
        track({
          name: 'transaction_sheet_abandon',
          params: { had_amount: amountTextRef.current.trim() !== '', duration_ms: Date.now() - openedAt.current },
        });
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Recently used envelopes first, then the rest in sort order.
  const pickerItems: EnvelopeMonth[] = useMemo(() => {
    const items = summary?.envelopes ?? [];
    const recent = suggestions.data?.envelopeIds ?? [];
    const rank = new Map(recent.map((rid, i) => [rid, i]));
    return [...items].sort((a, b) => (rank.get(a.envelope.id) ?? 1e6 + a.envelope.sortOrder) - (rank.get(b.envelope.id) ?? 1e6 + b.envelope.sortOrder));
  }, [summary, suggestions.data]);

  // Payee rule: auto-select the learned envelope unless the user picked one.
  const lookupRef = useRef(lookupPayee);
  lookupRef.current = lookupPayee;
  useEffect(() => {
    const p = payee.trim();
    if (kind !== 'expense' || p === '' || manualEnvelope.current) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      lookupRef.current(p).then(
        (found) => {
          if (cancelled || found === null || manualEnvelope.current) return;
          setEnvelopeId(found);
          setAutoSelectedId(found);
          setEnvelopeError(undefined);
        },
        () => {},
      );
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [payee, kind]);

  const pickEnvelope = (eid: Id) => {
    manualEnvelope.current = true;
    setEnvelopeId(eid);
    setEnvelopeError(undefined);
  };

  const save = async () => {
    const parsed = money.parse(amountText);
    let valid = true;
    if (!parsed.ok) {
      setAmountError(report(MONEY_ERROR_CODES[parsed.error]));
      valid = false;
    }
    if (kind === 'expense' && envelopeId === null) {
      setEnvelopeError(report('envelope_required'));
      valid = false;
    }
    if (!valid || !parsed.ok) return;
    const input = {
      kind,
      amountMinor: parsed.minor,
      envelopeId: kind === 'expense' ? envelopeId : null,
      payee: payee.trim() === '' ? null : payee.trim(),
      note: note.trim() === '' ? null : note.trim(),
      date,
    };
    setSaving(true);
    try {
      if (existing === null) {
        await actions.create(input);
        track({
          name: 'transaction_add',
          params: {
            kind,
            source,
            amount_bucket: amountBucket(money.major(parsed.minor)),
            has_payee: input.payee !== null,
            has_note: input.note !== null,
            date_is_today: date === today,
            envelope_auto_selected: kind === 'expense' && autoSelectedId !== null && autoSelectedId === envelopeId,
            duration_ms: Date.now() - openedAt.current,
          },
        });
      } else {
        await actions.update(existing.id, input);
        track({
          name: 'transaction_edit',
          params: {
            kind,
            changed_amount: parsed.minor !== existing.amountMinor,
            changed_envelope: input.envelopeId !== existing.envelopeId,
            changed_date: date !== existing.date,
          },
        });
      }
      finished.current = true;
      success();
      router.back();
      if (existing === null) void promptReview((allTransactions.data?.length ?? 0) + 1);
    } catch (e) {
      alertThrown(e);
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = () => {
    if (existing === null) return;
    Alert.alert(t('transactions:deleteConfirmTitle'), t('transactions:deleteConfirmBody'), [
      { text: t('common:actions.cancel'), style: 'cancel' },
      {
        text: t('common:actions.delete'),
        style: 'destructive',
        onPress: async () => {
          try {
            await actions.delete(existing.id);
            track({ name: 'transaction_delete', params: { kind: existing.kind } });
            finished.current = true;
            success();
            router.back();
          } catch (e) {
            alertThrown(e);
          }
        },
      },
    ]);
  };

  return (
    <SheetScreen
      screenName={editing ? 'edit_transaction_sheet' : 'add_transaction_sheet'}
      title={editing ? t('transactions:editTitle') : t('transactions:addTitle')}
      onClose={() => router.back()}
      closeAnalyticsId="transaction_close"
      destructive={
        editing ? (
          <Button
            title={t('transactions:delete')}
            variant="danger-text"
            icon="trash"
            fullWidth
            analyticsId="transaction_delete"
            onPress={confirmDelete}
          />
        ) : undefined
      }
      footer={<Button title={t('common:actions.save')} fullWidth elevated loading={saving} analyticsId="transaction_save" onPress={save} />}>
      <SegmentedControl
        accessibilityLabel={t('transactions:kindLabel')}
        value={kind}
        onChange={(k) => {
          setKind(k);
          setEnvelopeError(undefined);
        }}
        options={[
          { value: 'expense', label: t('transactions:expense'), analyticsId: 'transaction_kind_expense' },
          { value: 'income', label: t('transactions:income'), analyticsId: 'transaction_kind_income' },
        ]}
      />
      <AmountField
        label={t('transactions:amount')}
        hideLabel
        value={amountText}
        onChangeText={(text) => {
          setAmountText(text);
          setAmountError(undefined);
        }}
        autoFocus={!editing}
        errorText={amountError}
        tone={kind === 'income' ? 'success' : 'default'}
      />
      {kind === 'expense' ? (
        pickerItems.length > 0 ? (
          <EnvelopePicker
            items={pickerItems}
            value={envelopeId}
            onChange={pickEnvelope}
            errorText={envelopeError}
            note={autoSelectedId !== null && autoSelectedId === envelopeId ? t('transactions:autoSelected') : undefined}
            analyticsId="transaction_envelope_pick"
          />
        ) : summary !== undefined ? (
          <View className="gap-1">
            <AppText variant="caption" weight="medium" muted>
              {t('transactions:envelope')}
            </AppText>
            <AppText muted>{t('transactions:noEnvelopes')}</AppText>
          </View>
        ) : null
      ) : (
        <AppText variant="callout" muted>
          {t('transactions:incomeHint')}
        </AppText>
      )}
      <PayeeField
        value={payee}
        onChangeText={setPayee}
        onPick={(p) => setPayee(p)}
        suggestions={suggestions.data?.payees ?? []}
      />
      <DateField value={date} onChange={setDate} today={today} analyticsPrefix="transaction" />
      <TextField
        label={t('transactions:note')}
        placeholder={t('transactions:notePlaceholder')}
        value={note}
        onChangeText={setNote}
        maxLength={MAX_NOTE_LENGTH}
        multiline
      />
    </SheetScreen>
  );
}
