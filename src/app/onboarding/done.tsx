// Onboarding 6/6: Done → saves everything, then the Envelopes home.
import { useState } from 'react';
import { View } from 'react-native';

import { MoneyText } from '@/components/common';
import { OnboardingTop, useOnboardingStepView } from '@/components/onboarding/OnboardingTop';
import { AppText, Button, Card, FormScreen, IconTile, ListRow } from '@/components/ui';
import { useOnboardingFlow } from '@/hooks/use-onboarding-flow';
import { useReportError } from '@/hooks/use-report-error';
import { useT } from '@/hooks/use-t';
import { success } from '@/lib/haptics';
import { joinList } from '@/lib/i18n';

export default function OnboardingDone() {
  const t = useT();
  const flow = useOnboardingFlow();
  const { alertThrown } = useReportError();
  useOnboardingStepView('done');
  const [saving, setSaving] = useState(false);

  const finish = async () => {
    setSaving(true);
    try {
      await flow.finish();
      success();
    } catch (e) {
      alertThrown(e);
      setSaving(false);
    }
  };

  const funded = flow.allocations.length;

  return (
    <FormScreen
      screenName="onboarding_done"
      top={<OnboardingTop step="done" />}
      title={t('onboarding:done.title')}
      subtitle={t('onboarding:done.subtitle')}
      footer={<Button title={t('onboarding:done.cta')} fullWidth elevated loading={saving} analyticsId="onboarding_done_finish" onPress={finish} />}>
      <Card className="py-1">
        <ListRow
          leading={<IconTile icon="envelopes" tone="primary" />}
          title={t('onboarding:done.envelopes', { count: flow.envelopes.length })}
          subtitle={joinList(flow.envelopes.map((e) => `${e.emoji} ${e.name}`))}
        />
        <ListRow
          divider
          leading={<IconTile icon="wallet" tone="primary" />}
          title={flow.startingMinor !== null ? t('onboarding:done.startingBalance') : t('onboarding:done.noStartingBalance')}
          trailing={flow.startingMinor !== null ? <MoneyText minor={flow.startingMinor} weight="semibold" /> : undefined}
        />
        <ListRow
          divider
          leading={<IconTile icon="hand-coins" tone="primary" />}
          title={funded > 0 ? t('onboarding:done.funded', { count: funded }) : t('onboarding:done.notFunded')}
        />
      </Card>
      <View className="gap-1 px-1">
        <AppText variant="callout" muted>
          {t('onboarding:done.next')}
        </AppText>
      </View>
    </FormScreen>
  );
}
