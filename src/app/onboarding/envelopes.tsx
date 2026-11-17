// Onboarding 3/6: Pick your envelopes (templates + "Add your own").
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { EnvelopeForm, type EnvelopeFormValue } from '@/components/envelopes/EnvelopeForm';
import { OnboardingTop, useOnboardingStepView } from '@/components/onboarding/OnboardingTop';
import { AppText, Button, Chip, FormScreen, Sheet } from '@/components/ui';
import { DEFAULT_ENVELOPE_EMOJI, ENVELOPE_TEMPLATES } from '@/constants/templates';
import { templateLabelKey, useOnboardingFlow } from '@/hooks/use-onboarding-flow';
import { useReportError } from '@/hooks/use-report-error';
import { useT } from '@/hooks/use-t';
import { track, trackScreen } from '@/lib/analytics';

export default function OnboardingEnvelopes() {
  const t = useT();
  const flow = useOnboardingFlow();
  const { report } = useReportError();
  useOnboardingStepView('envelopes');
  const [adding, setAdding] = useState(false);
  useEffect(() => {
    if (adding) trackScreen('onboarding_add_own_sheet');
  }, [adding]);
  const [draft, setDraft] = useState<EnvelopeFormValue>({ name: '', emoji: DEFAULT_ENVELOPE_EMOJI, targetText: '' });
  const [nameError, setNameError] = useState<string | undefined>();
  const [emptyError, setEmptyError] = useState<string | undefined>();

  const count = flow.envelopes.length;

  const toggle = (id: string) => {
    setEmptyError(undefined);
    flow.toggleTemplate(id);
  };

  const openAdd = () => {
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
      params: { count, template_count: count - custom, custom_count: custom },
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
          <AppText variant="callout" weight="semibold" tone="muted" className="text-center" accessibilityLiveRegion="polite">
            {t('onboarding:envelopes.count', { count })}
          </AppText>
          <Button title={t('common:actions.continue')} fullWidth elevated analyticsId="onboarding_envelopes_continue" onPress={next} />
        </>
      }>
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
        screenName="onboarding_add_own_sheet"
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
