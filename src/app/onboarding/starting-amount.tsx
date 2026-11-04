// Onboarding 4/6: How much money do you have to budget right now? (skippable)
import { router } from 'expo-router';
import { useState } from 'react';

import { MONEY_ERROR_CODES } from '@/components/assign/money-errors';
import { AmountField } from '@/components/common';
import { OnboardingTop, useOnboardingStepView } from '@/components/onboarding/OnboardingTop';
import { AppText, Button, FormScreen } from '@/components/ui';
import { useMoney } from '@/hooks/use-format-money';
import { useOnboardingFlow } from '@/hooks/use-onboarding-flow';
import { useReportError } from '@/hooks/use-report-error';
import { useT } from '@/hooks/use-t';
import { track } from '@/lib/analytics';
import { amountBucket } from '@/lib/analytics/buckets';

export default function OnboardingStartingAmount() {
  const t = useT();
  const flow = useOnboardingFlow();
  const money = useMoney();
  const { report } = useReportError();
  useOnboardingStepView('starting_amount');
  const [text, setText] = useState(flow.startingMinor !== null ? money.toInput(flow.startingMinor) : '');
  const [error, setError] = useState<string | undefined>();

  const next = () => {
    const parsed = money.parse(text);
    if (!parsed.ok) {
      setError(report(MONEY_ERROR_CODES[parsed.error]));
      return;
    }
    flow.setStartingMinor(parsed.minor);
    track({ name: 'onboarding_starting_amount', params: { amount_bucket: amountBucket(money.major(parsed.minor)), skipped: false } });
    flow.stepComplete('starting_amount');
    router.push('/onboarding/assign');
  };

  const skip = () => {
    flow.setStartingMinor(null);
    flow.setAllocations([]);
    track({ name: 'onboarding_starting_amount', params: { amount_bucket: amountBucket(0), skipped: true } });
    flow.stepSkip('starting_amount');
    // Nothing to assign without money: the Assign step is skipped too.
    flow.stepSkip('assign');
    router.push('/onboarding/done');
  };

  return (
    <FormScreen
      screenName="onboarding_starting_amount"
      top={<OnboardingTop step="starting_amount" />}
      title={t('onboarding:startingAmount.title')}
      subtitle={t('onboarding:startingAmount.subtitle')}
      footer={
        <>
          <Button title={t('common:actions.continue')} fullWidth elevated analyticsId="onboarding_starting_amount_continue" onPress={next} />
          <Button title={t('onboarding:startingAmount.skip')} variant="ghost" fullWidth analyticsId="onboarding_starting_amount_skip" onPress={skip} />
        </>
      }>
      <AmountField
        label={t('onboarding:startingAmount.label')}
        value={text}
        onChangeText={(v) => {
          setText(v);
          setError(undefined);
        }}
        autoFocus
        errorText={error}
        onSubmitEditing={next}
      />
      <AppText variant="callout" muted>
        {t('onboarding:startingAmount.help')}
      </AppText>
    </FormScreen>
  );
}
