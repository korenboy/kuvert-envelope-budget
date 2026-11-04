// RevenueCat error → typed outcome. Pure module (no react-native-purchases import: the
// PURCHASES_ERROR_CODE values are compared as their string values, names in comments).
import type { PurchaseErrorCode } from '../analytics/events.ts';

export type MappedPurchaseError =
  | { kind: 'cancelled' }
  | { kind: 'pending' }
  | { kind: 'failed'; code: PurchaseErrorCode; storeCode: string | null };

/** PURCHASES_ERROR_CODE (react-native-purchases 10.x / purchases-typescript-internal 19.x) → our code. */
export const STORE_ERROR_CODE_MAP: Readonly<Record<string, PurchaseErrorCode | 'cancelled' | 'pending'>> = {
  '0': 'unknown', // UNKNOWN_ERROR
  '1': 'cancelled', // PURCHASE_CANCELLED_ERROR
  '2': 'store_problem', // STORE_PROBLEM_ERROR
  '3': 'not_allowed', // PURCHASE_NOT_ALLOWED_ERROR
  '4': 'product_unavailable', // PURCHASE_INVALID_ERROR
  '5': 'product_unavailable', // PRODUCT_NOT_AVAILABLE_FOR_PURCHASE_ERROR
  '6': 'already_owned', // PRODUCT_ALREADY_PURCHASED_ERROR
  '7': 'already_owned', // RECEIPT_ALREADY_IN_USE_ERROR
  '8': 'invalid_receipt', // INVALID_RECEIPT_ERROR
  '9': 'invalid_receipt', // MISSING_RECEIPT_FILE_ERROR
  '10': 'network', // NETWORK_ERROR
  '11': 'configuration', // INVALID_CREDENTIALS_ERROR
  '12': 'store_problem', // UNEXPECTED_BACKEND_RESPONSE_ERROR
  '13': 'already_owned', // RECEIPT_IN_USE_BY_OTHER_SUBSCRIBER_ERROR
  '14': 'configuration', // INVALID_APP_USER_ID_ERROR
  '15': 'store_problem', // OPERATION_ALREADY_IN_PROGRESS_ERROR
  '16': 'store_problem', // UNKNOWN_BACKEND_ERROR
  '17': 'configuration', // INVALID_APPLE_SUBSCRIPTION_KEY_ERROR
  '18': 'not_allowed', // INELIGIBLE_ERROR
  '19': 'not_allowed', // INSUFFICIENT_PERMISSIONS_ERROR
  '20': 'pending', // PAYMENT_PENDING_ERROR (Ask to Buy / SCA)
  '23': 'configuration', // CONFIGURATION_ERROR
  '24': 'configuration', // UNSUPPORTED_ERROR
  '29': 'store_problem', // CUSTOMER_INFO_ERROR
  '30': 'store_problem', // SYSTEM_INFO_ERROR
  '32': 'network', // PRODUCT_REQUEST_TIMED_OUT_ERROR
  '33': 'network', // API_ENDPOINT_BLOCKED
  '35': 'network', // OFFLINE_CONNECTION_ERROR
  '37': 'invalid_receipt', // SIGNATURE_VERIFICATION_ERROR
  '38': 'configuration', // FEATURE_NOT_SUPPORTED_WITH_STORE_KIT_1
  '40': 'already_owned', // PURCHASE_BELONGS_TO_OTHER_USER
  '42': 'store_problem', // TEST_STORE_SIMULATED_PURCHASE_ERROR
};

function storeCodeOf(error: unknown): string | null {
  if (typeof error !== 'object' || error === null) return null;
  const code = (error as { code?: unknown }).code;
  if (typeof code === 'string') return code;
  if (typeof code === 'number' && Number.isFinite(code)) return String(code);
  return null;
}

/** Maps anything thrown by react-native-purchases to cancelled / pending / failed {code}. */
export function mapPurchasesError(error: unknown): MappedPurchaseError {
  if (typeof error === 'object' && error !== null && (error as { userCancelled?: unknown }).userCancelled === true) {
    return { kind: 'cancelled' };
  }
  const storeCode = storeCodeOf(error);
  const mapped = storeCode === null ? undefined : STORE_ERROR_CODE_MAP[storeCode];
  if (mapped === 'cancelled') return { kind: 'cancelled' };
  if (mapped === 'pending') return { kind: 'pending' };
  if (mapped !== undefined) return { kind: 'failed', code: mapped, storeCode };
  // UninitializedPurchasesError (no name set by the SDK): the SDK was never configured.
  if (error instanceof Error && (error.name === 'UninitializedPurchasesError' || /no singleton instance/i.test(error.message))) {
    return { kind: 'failed', code: 'configuration', storeCode };
  }
  return { kind: 'failed', code: 'unknown', storeCode };
}
