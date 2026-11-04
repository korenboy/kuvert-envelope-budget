import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { View } from 'react-native';

import { AppText, IconButton, ProgressBar } from '@/components/ui';
import { useOnboardingFlow } from '@/hooks/use-onboarding-flow';
import { useT } from '@/hooks/use-t';
import type { OnboardingStep } from '@/lib/analytics';

/** Steps with a progress indicator (welcome and done have none). */
const PROGRESS_STEPS: readonly OnboardingStep[] = ['currency', 'envelopes', 'starting_amount', 'assign'];

/** Logs onboarding_step_view every time the step comes into focus (also after going back). */
export function useOnboardingStepView(step: OnboardingStep): void {
  const { stepView } = useOnboardingFlow();
  useFocusEffect(
    useCallback(() => {
      stepView(step);
    }, [stepView, step]),
  );
}

/** Back button (logs onboarding_back) and "Step n of 4" progress. */
export function OnboardingTop({ step }: { step: OnboardingStep }) {
  const t = useT();
  const { back } = useOnboardingFlow();
  const index = PROGRESS_STEPS.indexOf(step);
  return (
    <View className="flex-row items-center gap-3">
      <IconButton
        icon="chevron-back"
        variant="soft"
        color="primary"
        analyticsId={`onboarding_${step}_back`}
        accessibilityLabel={t('common:actions.back')}
        onPress={() => back(step)}
      />
      {index >= 0 ? (
        <View className="flex-1 gap-1">
          <AppText variant="caption" muted>
            {t('onboarding:progress', { current: index + 1, total: PROGRESS_STEPS.length })}
          </AppText>
          <ProgressBar value={(index + 1) / PROGRESS_STEPS.length} />
        </View>
      ) : (
        <View className="flex-1" />
      )}
    </View>
  );
}
