// Settings → Currency picker. Changing it only changes the display symbol: amounts are not converted.
import { router } from 'expo-router';
import { Alert, View } from 'react-native';

import { CurrencyList, currencyName, LoadingState } from '@/components/common';
import { AppText, Card, Icon, SheetScreen } from '@/components/ui';
import { useReportError } from '@/hooks/use-report-error';
import { useSettings } from '@/hooks/use-settings';
import { useT } from '@/hooks/use-t';
import { track } from '@/lib/analytics';
import { success } from '@/lib/haptics';

export default function CurrencyPicker() {
  const t = useT();
  const settings = useSettings();
  const { alertThrown } = useReportError();
  const current = settings.data?.currency ?? 'USD';

  const apply = async (code: string) => {
    try {
      await settings.set('currency', code);
      track({ name: 'settings_change', params: { setting: 'currency', value: code } });
      success();
      router.back();
    } catch (e) {
      alertThrown(e);
    }
  };

  const choose = (code: string) => {
    if (code === current) {
      router.back();
      return;
    }
    Alert.alert(t('settings:currency.confirmTitle', { name: currencyName(code) }), t('settings:currency.warning'), [
      { text: t('common:actions.cancel'), style: 'cancel' },
      { text: t('settings:currency.confirm'), onPress: () => void apply(code) },
    ]);
  };

  return (
    <SheetScreen screenName="currency_picker" title={t('settings:currency.title')} onClose={() => router.back()} closeAnalyticsId="currency_close">
      <Card tone="warning" className="flex-row items-start gap-2">
        <Icon name="info" size={18} color="warning" />
        <View className="flex-1">
          <AppText variant="callout">{t('settings:currency.warning')}</AppText>
        </View>
      </Card>
      {settings.data === undefined ? <LoadingState /> : <CurrencyList value={current} onChange={choose} analyticsId="currency_pick" />}
    </SheetScreen>
  );
}
