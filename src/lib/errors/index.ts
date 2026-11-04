// Typed error codes shown to the user. CONTRACT (lead). Each code has an i18n key
// `errors:<code>` (namespace "errors"). Non-fatal errors are also sent to Crashlytics with
// the code (recordError). Pure module.
import type { PurchaseErrorCode } from '../analytics/events.ts';
import type { DataErrorCode } from '../data/repositories.ts';

export type AppErrorCode =
  | DataErrorCode
  | `purchase_${PurchaseErrorCode}`
  | 'restore_nothing'
  | 'export_failed'
  | 'export_no_rows'
  | 'face_id_unavailable'
  | 'face_id_failed'
  | 'amount_empty'
  | 'amount_invalid'
  | 'amount_too_many_decimals'
  | 'name_empty'
  | 'envelope_required'
  | 'rta_not_enough'
  | 'mail_unavailable'
  | 'link_failed';

export const APP_ERROR_CODES = [
  'not_found',
  'invalid_input',
  'amount_out_of_range',
  'envelope_has_balance',
  'envelope_has_history',
  'same_envelope',
  'storage_failed',
  'unknown',
  'purchase_network',
  'purchase_store_problem',
  'purchase_not_allowed',
  'purchase_product_unavailable',
  'purchase_already_owned',
  'purchase_invalid_receipt',
  'purchase_configuration',
  'purchase_offerings_empty',
  'purchase_unknown',
  'restore_nothing',
  'export_failed',
  'export_no_rows',
  'face_id_unavailable',
  'face_id_failed',
  'amount_empty',
  'amount_invalid',
  'amount_too_many_decimals',
  'name_empty',
  'envelope_required',
  'rta_not_enough',
  'mail_unavailable',
  'link_failed',
] as const satisfies readonly AppErrorCode[];

/** Maps any thrown value to a code (DataError → its code, else 'unknown'). */
export function errorCodeOf(error: unknown): AppErrorCode {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code: unknown }).code;
    if (typeof code === 'string' && (APP_ERROR_CODES as readonly string[]).includes(code)) {
      return code as AppErrorCode;
    }
  }
  return 'unknown';
}
