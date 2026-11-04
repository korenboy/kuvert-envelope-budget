// Onboarding stack (first launch only, SPEC §4.1). The flow state lives in the provider; the
// chosen currency formats every amount in the flow before it is saved.
import { Stack } from 'expo-router';
import type { ReactNode } from 'react';

import { colors } from '@/constants/theme';
import { MoneyCurrencyProvider } from '@/hooks/use-format-money';
import { OnboardingFlowProvider, useOnboardingFlow } from '@/hooks/use-onboarding-flow';

function CurrencyBridge({ children }: { children: ReactNode }) {
  const { currency } = useOnboardingFlow();
  return <MoneyCurrencyProvider currency={currency}>{children}</MoneyCurrencyProvider>;
}

export default function OnboardingLayout() {
  return (
    <OnboardingFlowProvider>
      <CurrencyBridge>
        <Stack screenOptions={{ headerShown: false, gestureEnabled: false, contentStyle: { backgroundColor: colors.background } }} />
      </CurrencyBridge>
    </OnboardingFlowProvider>
  );
}
