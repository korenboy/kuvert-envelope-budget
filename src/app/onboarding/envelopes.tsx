// Onboarding 3/6: Pick your envelopes (templates + "Add your own"; max 10 on the free plan).
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { EnvelopeForm, type EnvelopeFormValue } from '@/components/envelopes/EnvelopeForm';
import { OnboardingTop, useOnboardingStepView } from '@/components/onboarding/OnboardingTop';
import { AppText, Button, Chip, FormScreen, Icon, Sheet } from '@/components/ui';
import { DEFAULT_ENVELOPE_EMOJI, ENVELOPE_TEMPLATES } from '@/constants/templates';
import { useEntitlements } from '@/hooks/use-entitlements';
import { templateLabelKey, useOnboardingFlow } from '@/hooks/use-onboarding-flow';
import { useReportError } from '@/hooks/use-report-error';
import { useT } from '@/hooks/use-t';
import { track } from '@/lib/analytics';
import { FREE_ENVELOPE_LIMIT } from '@/lib/entitlements';
import { warning } from '@/lib/haptics';

export default function OnboardingEnvelopes() {
  const t = useT();
  const flow = useOnboardingFlow();
  const { isPro, canCreateEnvelope } = useEntitlements();
  const { report } = useReportError();
  useOnboardingStepView('envelopes');
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<EnvelopeFormValue>({ name: '', emoji: DEFAULT_ENVELOPE_EMOJI, targetText: '' });
  const [nameError, setNameError] = useState<string | undefined>();
  const [limitHint, setLimitHint] = useState(false);
  const [emptyError, setEmptyError] = useState<string | undefined>();

  const count = flow.envelopes.length;
  const atLimit = !canCreateEnvelope(count);

  const blockAtLimit = (): boolean => {
    if (!atLimit) return false;
    warning();
    setLimitHint(true);
    flow.markHitFreeLimit();
    return true;
  };

  const toggle = (id: string) => {
    if (!flow.selectedTemplates.includes(id) && blockAtLimit()) return;
    setEmptyError(undefined);
    flow.toggleTemplate(id);
  };

  const openAdd = () => {
    if (blockAtLimit()) return;
    setDraft({ name: '', emoji: DEFAULT_ENVELOPE_EMOJI, targetText: '' });
    setNameError(undefined);
    setAdding(true);
  };

  const saveCustom = () => {
    const name = draft.name.trim();
    if (name === '') {
      setNameError(report('name_empty'));
      return;
    }
    flow.addCustom(name, draft.emoji);
    setEmptyError(undefined);
    setAdding(false);
  };

  const next = () => {
    if (count === 0) {
      setEmptyError(report('envelope_required'));
      return;
    }
    const custom = flow.envelopes.filter((e) => !e.fromTemplate).length;
    track({
      name: 'onboarding_envelopes_selected',
      params: { count, template_count: count - custom, custom_count: custom, hit_free_limit: flow.hitFreeLimit },
    });
    flow.stepComplete('envelopes');
    router.push('/onboarding/starting-amount');
  };

  return (
    <FormScreen
      screenName="onboarding_envelopes"
      top={<OnboardingTop step="envelopes" />}
      title={t('onboarding:envelopes.title')}
      subtitle={t('onboarding:envelopes.subtitle')}
      footer={
        <>
          <AppText variant="callout" weight="semibold" tone={atLimit && !isPro ? 'warning' : 'muted'} className="text-center" accessibilityLiveRegion="polite">
            {isPro ? t('onboarding:envelopes.countPro', { count }) : t('onboarding:envelopes.count', { count, limit: FREE_ENVELOPE_LIMIT })}
          </AppText>
          <Button title={t('common:actions.continue')} fullWidth elevated analyticsId="onboarding_envelopes_continue" onPress={next} />
        </>
      }>
      {limitHint ? (
        <View className="flex-row items-start gap-2 rounded-md bg-warning-soft p-3" accessibilityLiveRegion="polite">
          <Icon name="info" size={18} color="warning" />
          <AppText variant="callout" className="flex-1">
            {t('onboarding:envelopes.limitHint', { limit: FREE_ENVELOPE_LIMIT })}
          </AppText>
        </View>
      ) : null}
      <View className="flex-row flex-wrap gap-2">
        {ENVELOPE_TEMPLATES.map((tpl) => (
          <Chip
            key={tpl.id}
            role="checkbox"
            label={t(templateLabelKey(tpl.id))}
            leading={<AppText maxFontSizeMultiplier={1.3}>{tpl.emoji}</AppText>}
            selected={flow.selectedTemplates.includes(tpl.id)}
            analyticsId="onboarding_template_toggle"
            onPress={() => toggle(tpl.id)}
          />
        ))}
        {flow.customs.map((c) => (
          <Chip
            key={c.key}
            role="checkbox"
            label={c.name}
            leading={<AppText maxFontSizeMultiplier={1.3}>{c.emoji}</AppText>}
            selected
            accessibilityHint={t('onboarding:envelopes.removeCustomHint')}
            analyticsId="onboarding_custom_remove"
            onPress={() => flow.removeCustom(c.key)}
          />
        ))}
      </View>
      <Button title={t('onboarding:envelopes.addOwn')} variant="secondary" icon="plus" analyticsId="onboarding_add_own" onPress={openAdd} />
      {emptyError !== undefined ? (
        <AppText variant="callout" tone="danger" accessibilityLiveRegion="polite">
          {emptyError}
        </AppText>
      ) : null}
      <Sheet
        visible={adding}
        onClose={() => setAdding(false)}
        screenName="onboarding_envelopes"
        title={t('onboarding:envelopes.addOwnTitle')}
        footer={<Button title={t('onboarding:envelopes.addOwnSave')} fullWidth elevated analyticsId="onboarding_add_own_save" onPress={saveCustom} />}>
        <EnvelopeForm
          value={draft}
          onChange={(v) => {
            setDraft(v);
            setNameError(undefined);
          }}
          nameError={nameError}
          analyticsPrefix="onboarding_custom"
          autoFocusName
          hideTarget
        />
      </Sheet>
    </FormScreen>
  );
}
