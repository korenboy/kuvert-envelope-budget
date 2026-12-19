import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { AppText, Icon, ListRow, TextField } from '@/components/ui';
import { COMMON_CURRENCIES } from '@/constants/currencies';
import { useT } from '@/hooks/use-t';
import i18n, { deviceLocaleTag, joinClauses } from '@/lib/i18n';
import { currencySymbol } from '@/lib/money';

/**
 * Currency name from `common:currencyNames` (Hermes has no Intl.DisplayNames), else
 * Intl.DisplayNames where available, else the code.
 */
export function currencyName(code: string, locale: string = deviceLocaleTag()): string {
  // i18n-dynamic: common:currencyNames.*
  const key = `common:currencyNames.${code}`;
  if (i18n.exists(key)) return i18n.t(key as 'common:currencyNames.USD');
  try {
    return new Intl.DisplayNames([locale], { type: 'currency' }).of(code) ?? code;
  } catch {
    return code;
  }
}

function safeSymbol(code: string, locale: string): string {
  try {
    return currencySymbol(code, locale);
  } catch {
    return code;
  }
}

export type CurrencyListProps = {
  value: string;
  onChange: (code: string) => void;
  analyticsId: string;
  /** Shown first (the device default), if not already selected. */
  suggested?: string | null;
};

/** Searchable list of COMMON_CURRENCIES (code, name, symbol). */
export function CurrencyList({ value, onChange, analyticsId, suggested }: CurrencyListProps) {
  const t = useT();
  const [query, setQuery] = useState('');
  const locale = deviceLocaleTag();
  const all = useMemo(() => {
    // The device default first (even when it is in the list); a current choice outside the
    // list is added at the top. Tapping never reorders the list under the finger.
    const codes = COMMON_CURRENCIES.filter((c) => c !== suggested);
    if (value && !codes.includes(value) && value !== suggested) codes.unshift(value);
    if (suggested) codes.unshift(suggested);
    return codes.map((code) => ({ code, name: currencyName(code, locale), symbol: safeSymbol(code, locale) }));
  }, [value, suggested, locale]);
  const q = query.trim().toLowerCase();
  const shown = q === '' ? all : all.filter((c) => c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q));

  return (
    <View className="gap-3">
      <TextField
        label={t('common:currency.search')}
        hideLabel
        placeholder={t('common:currency.search')}
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
      />
      <View className="rounded-lg bg-surface px-card py-1">
        {shown.length === 0 ? (
          <AppText muted className="py-4 text-center">
            {t('common:currency.noResults')}
          </AppText>
        ) : (
          shown.map((c, index) => {
            const selected = c.code === value;
            return (
              <ListRow
                key={c.code}
                divider={index > 0}
                leading={
                  <View className="h-10 w-10 items-center justify-center rounded-sm bg-surface-muted">
                    <AppText weight="semibold" maxFontSizeMultiplier={1.3}>
                      {c.symbol}
                    </AppText>
                  </View>
                }
                title={c.name}
                subtitle={c.code}
                trailing={selected ? <Icon name="check" size={20} color="primary" /> : undefined}
                analyticsId={analyticsId}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                accessibilityLabel={joinClauses([c.name, c.code])}
                onPress={() => onChange(c.code)}
              />
            );
          })
        )}
      </View>
    </View>
  );
}
