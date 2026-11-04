// Onboarding 1/6: Welcome.
import { router } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandMark } from '@/components/brand';
import { useOnboardingStepView } from '@/components/onboarding/OnboardingTop';
import { AppText, Button, Icon, ScreenNameProvider, type IconName } from '@/components/ui';
import { useOnboardingFlow } from '@/hooks/use-onboarding-flow';
import { useT } from '@/hooks/use-t';

export default function Welcome() {
  const t = useT();
  const flow = useOnboardingFlow();
  const { start } = flow;
  useEffect(() => start(), [start]);
  useOnboardingStepView('welcome');

  const points: { icon: IconName; text: string }[] = [
    { icon: 'shield-check', text: t('onboarding:welcome.pointNoBank') },
    { icon: 'lock', text: t('onboarding:welcome.pointPrivate') },
    { icon: 'piggy-bank', text: t('onboarding:welcome.pointRollover') },
  ];

  return (
    <ScreenNameProvider name="onboarding_welcome">
      <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
        <View className="flex-1 justify-center gap-8 px-screen">
          <BrandMark size={88} accessibilityLabel={t('common:appName')} />
          <View className="gap-2">
            <AppText variant="display" accessibilityRole="header">
              {t('onboarding:welcome.title')}
            </AppText>
            <AppText variant="headline" muted>
              {t('onboarding:welcome.subtitle')}
            </AppText>
          </View>
          <View className="gap-4">
            {points.map((p) => (
              <View key={p.icon} className="flex-row items-center gap-3">
                <View className="h-10 w-10 items-center justify-center rounded-full bg-primary-soft">
                  <Icon name={p.icon} size={20} color="primary" />
                </View>
                <AppText className="flex-1">{p.text}</AppText>
              </View>
            ))}
          </View>
        </View>
        <View className="px-screen pb-4 pt-3">
          <Button
            title={t('onboarding:welcome.cta')}
            fullWidth
            elevated
            analyticsId="onboarding_welcome_start"
            onPress={() => {
              flow.stepComplete('welcome');
              router.push('/onboarding/currency');
            }}
          />
        </View>
      </SafeAreaView>
    </ScreenNameProvider>
  );
}
