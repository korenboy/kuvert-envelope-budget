// Assign / Move money sheet (SPEC §4.4). One screen with two modes: `/assign` (assign_sheet)
// and `/move-money` or `/assign?mode=move` (move_money_sheet).
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { AmountField, ErrorState, LoadingState } from '@/components/common';
import { AppText, Button, SegmentedControl, SheetScreen } from '@/components/ui';
import { useAssignmentActions } from '@/hooks/use-assignments';
import { useBudgetData } from '@/hooks/use-budget';
import { useCurrentMonth } from '@/hooks/use-clock';
import { useMoney } from '@/hooks/use-format-money';
import { useReportError } from '@/hooks/use-report-error';
import { useT } from '@/hooks/use-t';
import { track, type AssignOpenSource, type MoveMoneySource } from '@/lib/analytics';
import { amountBucket } from '@/lib/analytics/buckets';
import type { MonthSummary } from '@/lib/budget';
import { isValidYearMonth } from '@/lib/time';
import type { BudgetData, YearMonth } from '@/lib/data';
import { success } from '@/lib/haptics';

import { AssignNoticeText, AssignRows, RtaBanner } from './AssignEditor';
import { EnvelopeSelect, type MoneyPlace } from './EnvelopeSelect';
import { MONEY_ERROR_CODES } from './money-errors';
import { useAssignDrafts } from './use-assign-drafts';

type Mode = 'assign' | 'move';

type Params = {
  mode?: string;
  month?: string;
  source?: string;
  envelopeId?: string;
  from?: string;
  to?: string;
  amount?: string;
};

const ASSIGN_SOURCES: readonly AssignOpenSource[] = ['home_card', 'envelope_detail', 'onboarding'];
const MOVE_SOURCES: readonly MoveMoneySource[] = ['assign_sheet', 'envelope_detail', 'archive_sheet', 'overspent_badge'];

export function AssignScreen({ defaultMode }: { defaultMode: Mode }) {
  const params = useLocalSearchParams<Params>();
  const t = useT();
  const currentMonth = useCurrentMonth();
  const month: YearMonth = typeof params.month === 'string' && isValidYearMonth(params.month) ? params.month : currentMonth;
  const mode: Mode = params.mode === 'move' ? 'move' : params.mode === 'assign' ? 'assign' : defaultMode;
  const budget = useBudgetData();

  if (budget.data === undefined) {
    return (
      <SheetScreen
        screenName={mode === 'move' ? 'move_money_sheet' : 'assign_sheet'}
        title={mode === 'move' ? t('assign:move.title') : t('assign:title')}
        onClose={() => router.back()}
        closeAnalyticsId="assign_close">
        {budget.error !== null ? <ErrorState error={budget.error} onRetry={budget.reload} /> : <LoadingState />}
      </SheetScreen>
    );
  }
  return <AssignContent data={budget.data} month={month} mode={mode} params={params} />;
}

function AssignContent({ data, month, mode, params }: { data: BudgetData; month: YearMonth; mode: Mode; params: Params }) {
  const t = useT();
  const editor = useAssignDrafts(data, month);
  const actions = useAssignmentActions();
  const money = useMoney();
  const { report, alertThrown } = useReportError();
  const [saving, setSaving] = useState(false);
  const completed = useRef(false);
  const changedRef = useRef(0);
  changedRef.current = editor.allocations.length;
  const openedInAssign = useRef(mode === 'assign');

  const assignSource: AssignOpenSource = ASSIGN_SOURCES.includes(params.source as AssignOpenSource)
    ? (params.source as AssignOpenSource)
    : 'home_card';

  useEffect(() => {
    if (openedInAssign.current) track({ name: 'assign_open', params: { source: assignSource } });
    return () => {
      if (openedInAssign.current && !completed.current) {
        track({ name: 'assign_cancel', params: { envelopes_changed: changedRef.current } });
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const switchMode = (next: Mode) => {
    if (next === 'assign' && !openedInAssign.current) {
      openedInAssign.current = true;
      track({ name: 'assign_open', params: { source: assignSource } });
    }
    router.setParams({ mode: next });
  };

  const saveAssign = async () => {
    const invalid = Object.values(editor.invalid);
    if (invalid.length > 0) {
      // every invalid row is shown inline: report each one when the save is blocked (not while typing)
      for (const error of invalid) report(MONEY_ERROR_CODES[error]);
      return;
    }
    if (editor.allocations.length === 0) {
      router.back();
      return;
    }
    setSaving(true);
    try {
      await actions.assign(editor.allocations.map((a) => ({ envelopeId: a.envelopeId, month, amountMinor: a.amountMinor })));
      completed.current = true;
      track({
        name: 'assign_complete',
        params: {
          envelopes_changed: editor.allocations.length,
          used_fill_to_target: editor.usedFillToTarget,
          used_fill_all: editor.usedFillAll,
          amount_bucket: amountBucket(money.major(editor.totalMinor)),
          rta_after_negative: editor.preview.readyToAssignMinor < 0,
        },
      });
      success();
      router.back();
    } catch (e) {
      alertThrown(e);
    } finally {
      setSaving(false);
    }
  };

  const modeSwitch = (
    <View className="px-screen pb-2">
      <SegmentedControl
        accessibilityLabel={t('assign:modeLabel')}
        value={mode}
        onChange={switchMode}
        options={[
          { value: 'assign', label: t('assign:modeAssign'), analyticsId: 'assign_mode_assign' },
          { value: 'move', label: t('assign:modeMove'), analyticsId: 'assign_mode_move' },
        ]}
      />
    </View>
  );

  if (mode === 'move') {
    return (
      <MoveMoney
        summary={editor.base}
        month={month}
        params={params}
        header={modeSwitch}
        sourceFallback={openedInAssign.current ? 'assign_sheet' : 'envelope_detail'}
        onCompleted={() => {
          // A saved move also completes the sheet: no assign_cancel on close.
          completed.current = true;
        }}
      />
    );
  }

  const hasEnvelopes = editor.preview.envelopes.length > 0;
  return (
    <SheetScreen
      screenName="assign_sheet"
      title={t('assign:title')}
      onClose={() => router.back()}
      closeAnalyticsId="assign_close"
      header={
        <>
          {modeSwitch}
          <RtaBanner amountMinor={editor.preview.readyToAssignMinor} />
        </>
      }
      footer={
        <View className="gap-2">
          {hasEnvelopes ? (
            <Button
              title={t('assign:fillAllToTarget')}
              variant="secondary"
              icon="wand-sparkles"
              fullWidth
              analyticsId="assign_fill_all"
              onPress={editor.fillAll}
            />
          ) : null}
          <Button
            title={
              editor.totalMinor > 0 ? t('assign:saveAmount', { amount: money.format(editor.totalMinor) }) : t('assign:save')
            }
            fullWidth
            elevated
            loading={saving}
            disabled={editor.allocations.length === 0}
            analyticsId="assign_save"
            onPress={saveAssign}
          />
        </View>
      }>
      <AssignNoticeText notice={editor.notice} />
      {hasEnvelopes ? (
        <>
          <AppText variant="callout" muted>
            {t('assign:intro')}
          </AppText>
          <AssignRows editor={editor} focusId={params.envelopeId} analyticsPrefix="assign" />
        </>
      ) : (
        <AppText muted>{t('assign:noEnvelopes')}</AppText>
      )}
    </SheetScreen>
  );
}

type MoveMoneyProps = {
  summary: MonthSummary;
  month: YearMonth;
  params: Params;
  header: ReactNode;
  sourceFallback: MoveMoneySource;
  onCompleted: () => void;
};

function MoveMoney({ summary, month, params, header, sourceFallback, onCompleted }: MoveMoneyProps) {
  const t = useT();
  const money = useMoney();
  const actions = useAssignmentActions();
  const { report, alertThrown } = useReportError();
  const ids = new Set(summary.envelopes.map((e) => e.envelope.id));
  const asPlace = (v: string | undefined): MoneyPlace | null => (v === 'rta' ? 'rta' : v !== undefined && ids.has(v) ? v : null);
  const [from, setFrom] = useState<MoneyPlace | null>(asPlace(params.from));
  const [to, setTo] = useState<MoneyPlace | null>(asPlace(params.to));
  const prefill = Number(params.amount);
  const [amountText, setAmountText] = useState(Number.isInteger(prefill) && prefill > 0 ? money.toInput(prefill) : '');
  const [errors, setErrors] = useState<{ from?: string; to?: string; amount?: string }>({});
  const [saving, setSaving] = useState(false);
  const source: MoveMoneySource = MOVE_SOURCES.includes(params.source as MoveMoneySource)
    ? (params.source as MoveMoneySource)
    : sourceFallback;

  const toItem = summary.envelopes.find((e) => e.envelope.id === to);

  const save = async () => {
    const next: typeof errors = {};
    if (from === null) next.from = report('envelope_required');
    if (to === null) next.to = report('envelope_required');
    if (from !== null && from === to) next.to = report('same_envelope');
    const parsed = money.parse(amountText);
    if (!parsed.ok) next.amount = report(MONEY_ERROR_CODES[parsed.error]);
    setErrors(next);
    if (Object.keys(next).length > 0 || !parsed.ok || from === null || to === null) return;
    const amountMinor = parsed.minor;
    setSaving(true);
    try {
      if (from !== 'rta' && to !== 'rta') {
        await actions.move({ fromEnvelopeId: from, toEnvelopeId: to, month, amountMinor });
      } else if (to === 'rta' && from !== 'rta') {
        await actions.assign([{ envelopeId: from, month, amountMinor: -amountMinor }]);
      } else if (from === 'rta' && to !== 'rta') {
        await actions.assign([{ envelopeId: to, month, amountMinor }]);
      }
      onCompleted();
      track({
        name: 'move_money',
        params: { source, amount_bucket: amountBucket(money.major(amountMinor)), covered_overspend: toItem !== undefined && toItem.availableMinor < 0 },
      });
      success();
      router.back();
    } catch (e) {
      alertThrown(e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <SheetScreen
      screenName="move_money_sheet"
      title={t('assign:move.title')}
      onClose={() => router.back()}
      closeAnalyticsId="move_close"
      header={header}
      footer={<Button title={t('assign:move.save')} icon="arrow-left-right" fullWidth elevated loading={saving} analyticsId="move_save" onPress={save} />}>
      <AppText variant="callout" muted>
        {t('assign:move.intro')}
      </AppText>
      {toItem !== undefined && toItem.availableMinor < 0 ? (
        <AppText variant="callout" tone="danger">
          {t('assign:move.coverHint', { name: toItem.envelope.name, amount: money.format(-toItem.availableMinor) })}
        </AppText>
      ) : null}
      <EnvelopeSelect
        label={t('assign:move.from')}
        value={from}
        onChange={(v) => {
          setFrom(v);
          setErrors((e) => ({ ...e, from: undefined }));
        }}
        items={summary.envelopes}
        rtaMinor={summary.readyToAssignMinor}
        exclude={to !== null ? [to] : []}
        analyticsId="move_from"
        errorText={errors.from}
      />
      <EnvelopeSelect
        label={t('assign:move.to')}
        value={to}
        onChange={(v) => {
          setTo(v);
          setErrors((e) => ({ ...e, to: undefined }));
        }}
        items={summary.envelopes}
        rtaMinor={summary.readyToAssignMinor}
        exclude={from !== null ? [from] : []}
        analyticsId="move_to"
        errorText={errors.to}
      />
      <AmountField
        label={t('assign:move.amount')}
        value={amountText}
        onChangeText={(text) => {
          setAmountText(text);
          setErrors((e) => ({ ...e, amount: undefined }));
        }}
        errorText={errors.amount}
      />
    </SheetScreen>
  );
}
