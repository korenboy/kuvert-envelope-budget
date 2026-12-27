// Settings → Currency picker. Changing it only changes the display symbol: amounts are not converted.
import { FALLBACK_CURRENCY } from '@/constants/currencies';
import { router } from 'expo-router';
import { Alert, View } from 'react-native';

import { CurrencyList, currencyName, LoadingState } from '@/components/common';
import { AppText, Card, Icon, SheetScreen } from '@/components/ui';
import { useReportError } from '@/hooks/use-report-error';
import { useSettings } from '@/hooks/use-settings';
import { useT } from '@/hooks/use-t';
import { track } from '@/lib/analytics';
import { success } from '@/lib/haptics';
import { deviceLocaleTag, deviceCurrency } from '@/lib/i18n';
import { currencyFractionDigits, formatMoney } from '@/lib/money';

export default function CurrencyPicker() {
  const t = useT();
  const settings = useSettings();
  const { alertThrown } = useReportError();
  const current = settings.data?.currency ?? deviceCurrency() ?? FALLBACK_CURRENCY;

  const apply = async (code: string) => {
    try {
      await settings.set('currency', code);
      // No value: a currency code is a user choice, not a boolean/enum the catalog allows.
      track({ name: 'setting_changed', params: { setting: 'currency' } });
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
    // Amounts are stored in minor units: between currencies with different decimals (USD ↔ JPY)
    // the same number reads 100× bigger or smaller. Say so with a concrete example.
    const sample = 10_000;
    const body =
      currencyFractionDigits(code) === currencyFractionDigits(current)
        ? t('settings:currency.warning')
        : t('settings:currency.decimalsWarning', {
            before: formatMoney(sample, current, deviceLocaleTag()),
            after: formatMoney(sample, code, deviceLocaleTag()),
          });
    Alert.alert(t('settings:currency.confirmTitle', { name: currencyName(code) }), body, [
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
