// "Help improve Kuvert": the one consent sheet, shown while the analytics consent is "unset"
// (first launch, and the first launch after updating from 1.0.0), before onboarding starts.
// Both answers are equal: the root navigator moves on (onboarding or home) once the choice is
// saved, and the app works the same either way. Not tracked: nothing may be sent before consent.
import { useState } from 'react';
import { PixelRatio, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandMark } from '@/components/brand';
import { AppText, Button, Card, Touchable } from '@/components/ui';
import { useAnalyticsConsent } from '@/hooks/use-analytics-consent';
import { useOpenPrivacyPolicy } from '@/hooks/use-open-privacy-policy';
import { useReportError } from '@/hooks/use-report-error';
import { useT } from '@/hooks/use-t';

export default function ConsentSheet() {
  const t = useT();
  const consent = useAnalyticsConsent();
  const { alertThrown } = useReportError();
  const openPrivacyPolicy = useOpenPrivacyPolicy();
  const [saving, setSaving] = useState(false);
  // Large Dynamic Type: stack the buttons (same size, same variant) instead of side by side.
  const stacked = PixelRatio.getFontScale() > 1.3;

  const choose = async (accept: boolean) => {
    setSaving(true);
    try {
      if (accept) await consent.accept('first_launch');
      else await consent.decline();
    } catch (e) {
      alertThrown(e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
      {/* Scrolls at accessibility text sizes so both buttons stay reachable. */}
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} bounces={false}>
      <View className="flex-1 items-center justify-center px-screen py-6">
        <BrandMark size={88} accessibilityLabel={t('common:appName')} />
      </View>
      <View className="px-screen pb-4">
        <Card>
          <View className="gap-3">
            <AppText variant="title" accessibilityRole="header">
              {t('common:consent.title')}
            </AppText>
            <AppText muted>{t('common:consent.body')}</AppText>
            <AppText muted>{t('common:consent.recipients')}</AppText>
            {/* Not a choice: opens the policy in the in-app browser; this screen stays in place. */}
            <Touchable
              analyticsId="consent_privacy_policy"
              accessibilityRole="link"
              accessibilityLabel={t('settings:privacyPolicy')}
              onPress={() => void openPrivacyPolicy()}
              className="min-h-[44px] justify-center self-start"
            >
              <AppText weight="medium" tone="primary" style={{ textDecorationLine: 'underline' }}>
                {t('settings:privacyPolicy')}
              </AppText>
            </Touchable>
            {/* Equal visual weight: same variant and size. */}
            <View className={`gap-3 pt-2 ${stacked ? 'flex-col' : 'flex-row'}`}>
              <View className={stacked ? '' : 'flex-1'}>
                <Button
                  title={t('common:consent.decline')}
                  variant="secondary"
                  fullWidth
                  disabled={saving}
                  analyticsId="consent_decline"
                  onPress={() => void choose(false)}
                />
              </View>
              <View className={stacked ? '' : 'flex-1'}>
                <Button
                  title={t('common:consent.allow')}
                  variant="secondary"
                  fullWidth
                  disabled={saving}
                  analyticsId="consent_allow"
                  onPress={() => void choose(true)}
                />
              </View>
            </View>
          </View>
        </Card>
      </View>
      </ScrollView>
    </SafeAreaView>
  );
}
