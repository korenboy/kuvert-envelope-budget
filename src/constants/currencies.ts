// Currencies offered in onboarding / settings (searchable). Display names come from
// Intl.DisplayNames where available (fallback: the code). Order = popularity for the US/EU launch.
export const COMMON_CURRENCIES: readonly string[] = [
  'USD', 'EUR', 'GBP', 'CAD', 'AUD', 'NZD', 'CHF', 'SEK', 'NOK', 'DKK', 'PLN', 'CZK', 'HUF',
  'RON', 'ILS', 'JPY', 'CNY', 'TWD', 'HKD', 'SGD', 'KRW', 'INR', 'MXN', 'BRL', 'ZAR', 'TRY', 'AED',
  'SAR', 'PHP', 'KHR', 'THB', 'MYR', 'IDR', 'NGN', 'KES', 'COP', 'CLP', 'ARS',
];

export const FALLBACK_CURRENCY = 'USD';
