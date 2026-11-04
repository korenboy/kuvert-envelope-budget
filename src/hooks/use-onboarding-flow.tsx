// Owned by agent B. Onboarding state shared by the six steps (src/app/onboarding/*) and its
// analytics (ANALYTICS §3.1). Nothing is persisted until the user finishes on the Done step:
// then envelopes (createMany), the starting balance, the assignments and the settings are
// written, and the paywall is shown once (source onboarding).
import { router } from 'expo-router';
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';

import { DEFAULT_ENVELOPE_EMOJI, ENVELOPE_TEMPLATES } from '@/constants/templates';
import { FALLBACK_CURRENCY } from '@/constants/currencies';
import { track, type OnboardingStep } from '@/lib/analytics';
import { ONBOARDING_STEPS } from '@/lib/analytics';
import type { Allocation } from '@/lib/budget';
import type { Envelope, Id, MinorUnits, Transaction } from '@/lib/data';
import type { resources } from '@/lib/i18n/resources';
import { deviceCurrency } from '@/lib/i18n';
import { openPaywall } from '@/lib/navigation/paywall';

import { useAssignmentActions } from './use-assignments';
import { useCurrentMonth, useToday } from './use-clock';
import { useEnvelopeActions } from './use-envelopes';
import { useSettings } from './use-settings';
import { useT } from './use-t';
import { useTransactionActions } from './use-transactions';

type TemplateId = keyof (typeof resources)['en']['onboarding']['templates'];

/** i18n key of a template label (keys exist for every ENVELOPE_TEMPLATES id). */
export function templateLabelKey(id: string): `onboarding:templates.${TemplateId}` {
  // i18n-dynamic: onboarding:templates.*
  return `onboarding:templates.${id as TemplateId}`;
}

export type CustomEnvelopeDraft = { key: string; name: string; emoji: string };

/** An envelope as chosen in onboarding (not saved yet). */
export type DraftEnvelope = { id: Id; name: string; emoji: string; fromTemplate: boolean };

type FlowState = {
  currency: string;
  defaultCurrency: string;
  setCurrency: (code: string) => void;
  selectedTemplates: readonly string[];
  toggleTemplate: (id: string) => void;
  customs: readonly CustomEnvelopeDraft[];
  addCustom: (name: string, emoji: string) => void;
  removeCustom: (key: string) => void;
  hitFreeLimit: boolean;
  markHitFreeLimit: () => void;
  /** Selected envelopes in display order (templates in template order, then custom ones). */
  envelopes: DraftEnvelope[];
  startingMinor: MinorUnits | null;
  setStartingMinor: (minor: MinorUnits | null) => void;
  allocations: readonly Allocation[];
  setAllocations: (allocations: readonly Allocation[]) => void;
  /** Engine input for the inline Assign step (drafts as envelopes, starting balance as income). */
  previewData: { envelopes: Envelope[]; transactions: Transaction[]; assignments: [] };
  // Analytics helpers.
  start: () => void;
  stepView: (step: OnboardingStep) => void;
  stepComplete: (step: OnboardingStep) => void;
  stepSkip: (step: OnboardingStep) => void;
  back: (from: OnboardingStep) => void;
  /** Persists everything, then goes home and opens the paywall once. Rejects on a write error. */
  finish: () => Promise<void>;
};

const FlowContext = createContext<FlowState | null>(null);

const stepIndex = (step: OnboardingStep) => ONBOARDING_STEPS.indexOf(step);

export function OnboardingFlowProvider({ children }: { children: ReactNode }) {
  const t = useT();
  const today = useToday();
  const currentMonth = useCurrentMonth();
  const settings = useSettings();
  const envelopeActions = useEnvelopeActions();
  const transactionActions = useTransactionActions();
  const assignmentActions = useAssignmentActions();

  const defaultCurrency = useMemo(() => deviceCurrency() ?? FALLBACK_CURRENCY, []);
  const [currency, setCurrency] = useState(defaultCurrency);
  const [selectedTemplates, setSelectedTemplates] = useState<string[]>(() =>
    ENVELOPE_TEMPLATES.filter((tpl) => tpl.preselected).map((tpl) => tpl.id),
  );
  const [customs, setCustoms] = useState<CustomEnvelopeDraft[]>([]);
  const [hitFreeLimit, setHitFreeLimit] = useState(false);
  const [startingMinor, setStartingMinor] = useState<MinorUnits | null>(null);
  const [allocations, setAllocations] = useState<readonly Allocation[]>([]);
  const customSeq = useRef(0);

  const startedAt = useRef<number | null>(null);
  const viewedAt = useRef<Partial<Record<OnboardingStep, number>>>({});
  // Retry-safe finish: steps already written are not written twice.
  const progress = useRef<{ ids: Map<Id, Id> | null; income: boolean; assigned: boolean }>({ ids: null, income: false, assigned: false });

  const envelopes: DraftEnvelope[] = useMemo(
    () => [
      ...ENVELOPE_TEMPLATES.filter((tpl) => selectedTemplates.includes(tpl.id)).map((tpl) => ({
        id: `tpl_${tpl.id}`,
        name: t(templateLabelKey(tpl.id)),
        emoji: tpl.emoji,
        fromTemplate: true,
      })),
      ...customs.map((c) => ({ id: c.key, name: c.name, emoji: c.emoji, fromTemplate: false })),
    ],
    [selectedTemplates, customs, t],
  );

  const previewData = useMemo(
    () => ({
      envelopes: envelopes.map(
        (e, i): Envelope => ({ id: e.id, name: e.name, emoji: e.emoji, sortOrder: i, targetMinor: null, archivedAt: null, createdAt: 0, updatedAt: 0 }),
      ),
      transactions:
        startingMinor === null
          ? []
          : [
              {
                id: 'starting_balance',
                kind: 'income' as const,
                amountMinor: startingMinor,
                envelopeId: null,
                payee: null,
                note: null,
                date: today,
                importBatchId: null,
                importHash: null,
                createdAt: 0,
                updatedAt: 0,
              },
            ],
      assignments: [] as [],
    }),
    [envelopes, startingMinor, today],
  );

  const start = useCallback(() => {
    if (startedAt.current !== null) return;
    startedAt.current = Date.now();
    track({ name: 'onboarding_start' });
  }, []);

  const stepView = useCallback((step: OnboardingStep) => {
    viewedAt.current[step] = Date.now();
    track({ name: 'onboarding_step_view', params: { step, step_index: stepIndex(step) } });
  }, []);

  const stepComplete = useCallback((step: OnboardingStep) => {
    const since = viewedAt.current[step] ?? Date.now();
    track({ name: 'onboarding_step_complete', params: { step, step_index: stepIndex(step), duration_ms: Date.now() - since } });
  }, []);

  const stepSkip = useCallback((step: OnboardingStep) => {
    track({ name: 'onboarding_step_skip', params: { step, step_index: stepIndex(step) } });
  }, []);

  const back = useCallback((from: OnboardingStep) => {
    track({ name: 'onboarding_back', params: { from_step: from } });
    if (router.canGoBack()) router.back();
  }, []);

  const finish = useCallback(async () => {
    const p = progress.current;
    await settings.set('currency', currency);
    if (p.ids === null) {
      const created = await envelopeActions.createMany(envelopes.map((e) => ({ name: e.name, emoji: e.emoji, targetMinor: null })));
      p.ids = new Map(envelopes.map((e, i) => [e.id, created[i]?.id ?? '']));
      envelopes.forEach((e, i) =>
        track({ name: 'envelope_create', params: { source: 'onboarding', from_template: e.fromTemplate, has_target: false, envelope_count: i + 1 } }),
      );
    }
    if (startingMinor !== null && !p.income) {
      await transactionActions.create({
        kind: 'income',
        amountMinor: startingMinor,
        envelopeId: null,
        payee: null,
        note: t('onboarding:startingAmount.note'),
        date: today,
      });
      p.income = true;
    }
    const ids = p.ids;
    const inputs = allocations
      .map((a) => ({ envelopeId: ids.get(a.envelopeId) ?? '', month: currentMonth, amountMinor: a.amountMinor }))
      .filter((a) => a.envelopeId !== '');
    if (inputs.length > 0 && !p.assigned) {
      await assignmentActions.assign(inputs);
      p.assigned = true;
    }
    const paywallSeen = settings.data?.paywallSeenOnboarding ?? false;
    await settings.set('onboardingCompleted', true);
    stepComplete('done');
    track({
      name: 'onboarding_complete',
      params: { duration_ms: Date.now() - (startedAt.current ?? Date.now()), envelope_count: envelopes.length },
    });
    router.replace('/');
    if (!paywallSeen) {
      await settings.set('paywallSeenOnboarding', true);
      setTimeout(() => openPaywall('onboarding'), 450);
    }
  }, [settings, currency, envelopeActions, envelopes, startingMinor, transactionActions, t, today, allocations, currentMonth, assignmentActions, stepComplete]);

  const value: FlowState = {
    currency,
    defaultCurrency,
    setCurrency,
    selectedTemplates,
    toggleTemplate: (id) => setSelectedTemplates((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id])),
    customs,
    addCustom: (name, emoji) => {
      customSeq.current += 1;
      setCustoms((c) => [...c, { key: `custom_${customSeq.current}`, name, emoji: emoji || DEFAULT_ENVELOPE_EMOJI }]);
    },
    removeCustom: (key) => setCustoms((c) => c.filter((x) => x.key !== key)),
    hitFreeLimit,
    markHitFreeLimit: () => setHitFreeLimit(true),
    envelopes,
    startingMinor,
    setStartingMinor,
    allocations,
    setAllocations,
    previewData,
    start,
    stepView,
    stepComplete,
    stepSkip,
    back,
    finish,
  };

  return <FlowContext.Provider value={value}>{children}</FlowContext.Provider>;
}

export function useOnboardingFlow(): FlowState {
  const value = useContext(FlowContext);
  if (value === null) throw new Error('useOnboardingFlow must be used inside <OnboardingFlowProvider>');
  return value;
}
