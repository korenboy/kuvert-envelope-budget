// Onboarding 2/6: Currency (prefilled from the device locale).
import { router } from 'expo-router';

import { CurrencyList } from '@/components/common';
import { OnboardingTop, useOnboardingStepView } from '@/components/onboarding/OnboardingTop';
import { Button, FormScreen } from '@/components/ui';
import { useOnboardingFlow } from '@/hooks/use-onboarding-flow';
import { useT } from '@/hooks/use-t';
import { track } from '@/lib/analytics';

export default function OnboardingCurrency() {
  const t = useT();
  const flow = useOnboardingFlow();
  useOnboardingStepView('currency');

  return (
    <FormScreen
      screenName="onboarding_currency"
      top={<OnboardingTop step="currency" />}
      title={t('onboarding:currency.title')}
      subtitle={t('onboarding:currency.subtitle')}
      footer={
        <Button
          title={t('common:actions.continue')}
          fullWidth
          elevated
          analyticsId="onboarding_currency_continue"
          onPress={() => {
            track({
              name: 'onboarding_currency_selected',
              params: { currency: flow.currency, changed_from_default: flow.currency !== flow.defaultCurrency },
            });
            flow.stepComplete('currency');
            router.push('/onboarding/envelopes');
          }}
        />
      }>
      <CurrencyList value={flow.currency} suggested={flow.defaultCurrency} onChange={flow.setCurrency} analyticsId="onboarding_currency_pick" />
    </FormScreen>
  );
}
