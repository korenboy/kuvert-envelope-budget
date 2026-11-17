// Onboarding 5/6: Stuff your envelopes (the Assign editor inline, with "Fill evenly"; skippable).
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { View } from 'react-native';

import { AssignNoticeText, AssignRows, RtaBanner } from '@/components/assign/AssignEditor';
import { MONEY_ERROR_CODES } from '@/components/assign/money-errors';
import { useAssignDrafts } from '@/components/assign/use-assign-drafts';
import { OnboardingTop, useOnboardingStepView } from '@/components/onboarding/OnboardingTop';
import { Button, FormScreen } from '@/components/ui';
import { useCurrentMonth } from '@/hooks/use-clock';
import { useMoney } from '@/hooks/use-format-money';
import { useOnboardingFlow } from '@/hooks/use-onboarding-flow';
import { useReportError } from '@/hooks/use-report-error';
import { useT } from '@/hooks/use-t';
import { track } from '@/lib/analytics';
import { amountBucket } from '@/lib/analytics/buckets';

export default function OnboardingAssign() {
  const t = useT();
  const flow = useOnboardingFlow();
  const month = useCurrentMonth();
  const money = useMoney();
  const editor = useAssignDrafts(flow.previewData, month);
  const { report } = useReportError();
  useOnboardingStepView('assign');
  const done = useRef(false);
  const changedRef = useRef(0);
  changedRef.current = editor.allocations.length;

  useEffect(() => {
    track({ name: 'assign_open', params: { source: 'onboarding' } });
    return () => {
      if (!done.current) track({ name: 'assign_cancel', params: { envelopes_changed: changedRef.current } });
    };
  }, []);

  const next = () => {
    const invalid = Object.values(editor.invalid);
    if (invalid.length > 0) {
      for (const error of invalid) report(MONEY_ERROR_CODES[error]);
      return;
    }
    flow.setAllocations(editor.allocations);
    done.current = true;
    if (editor.allocations.length > 0) {
      track({
        name: 'assign_complete',
        params: {
          envelopes_changed: editor.allocations.length,
          used_fill_to_target: false,
          used_fill_all: false,
          amount_bucket: amountBucket(money.major(editor.totalMinor)),
          rta_after_negative: editor.preview.readyToAssignMinor < 0,
        },
      });
    }
    track({
      name: 'onboarding_assign_done',
      params: {
        envelopes_funded: editor.allocations.length,
        used_fill_evenly: editor.usedFillEvenly,
        rta_left_bucket: amountBucket(money.major(editor.preview.readyToAssignMinor)),
      },
    });
    flow.stepComplete('assign');
    router.push('/onboarding/done');
  };

  const skip = () => {
    done.current = true; // a skip is not an assign_cancel
    flow.setAllocations([]);
    flow.stepSkip('assign');
    router.push('/onboarding/done');
  };

  return (
    <FormScreen
      screenName="onboarding_assign"
      top={
        <View className="gap-3">
          <OnboardingTop step="assign" />
        </View>
      }
      title={t('onboarding:assign.title')}
      subtitle={t('onboarding:assign.subtitle')}
      footer={
        <>
          <Button title={t('common:actions.continue')} fullWidth elevated analyticsId="onboarding_assign_continue" onPress={next} />
          <Button title={t('onboarding:assign.skip')} variant="ghost" fullWidth analyticsId="onboarding_assign_skip" onPress={skip} />
        </>
      }>
      <View className="-mx-screen">
        <RtaBanner amountMinor={editor.preview.readyToAssignMinor} />
      </View>
      <Button
        title={t('onboarding:assign.fillEvenly')}
        variant="secondary"
        icon="wand-sparkles"
        fullWidth
        analyticsId="onboarding_assign_fill_evenly"
        onPress={() => editor.fillEvenly(editor.preview.envelopes.map((e) => e.envelope.id))}
      />
      <AssignNoticeText notice={editor.notice} />
      <AssignRows editor={editor} analyticsPrefix="onboarding_assign" hideTargets />
    </FormScreen>
  );
}
