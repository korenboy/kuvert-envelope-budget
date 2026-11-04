import type { AppErrorCode } from '@/lib/errors';
import type { MoneyParseError } from '@/lib/money';

/** parseMoneyInput errors → shown error codes. */
export const MONEY_ERROR_CODES: Record<MoneyParseError, AppErrorCode> = {
  empty: 'amount_empty',
  invalid: 'amount_invalid',
  too_many_decimals: 'amount_too_many_decimals',
  out_of_range: 'amount_out_of_range',
};
