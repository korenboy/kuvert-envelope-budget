// Owned by agent B. Route → analytics ScreenName (screen_view). Pure: node-tested.
import type { ScreenName } from '../lib/analytics/events.ts';

const STATIC_ROUTES: Record<string, ScreenName> = {
  '/': 'envelopes',
  '/transactions': 'transactions',
  '/settings': 'settings',
  '/onboarding': 'onboarding_welcome',
  '/onboarding/currency': 'onboarding_currency',
  '/onboarding/envelopes': 'onboarding_envelopes',
  '/onboarding/starting-amount': 'onboarding_starting_amount',
  '/onboarding/assign': 'onboarding_assign',
  '/onboarding/done': 'onboarding_done',
  '/assign': 'assign_sheet',
  '/move-money': 'move_money_sheet',
  '/envelope-new': 'new_envelope_sheet',
  '/envelope-edit': 'edit_envelope_sheet',
  '/envelope-archive': 'archive_envelope_sheet',
  '/archived': 'archived_envelopes',
  '/currency': 'currency_picker',
  '/paywall': 'paywall',
  '/dev': 'dev_gallery',
};

/**
 * The screen name of a pathname (Expo Router `usePathname()`, groups stripped). `/transaction`
 * is the add sheet, or the edit sheet when an `id` param is present. `/assign?mode=move` is the
 * Move money sheet (the Assign sheet's second mode). Unknown paths → null.
 */
export function screenNameForPath(pathname: string, params: { id?: string; mode?: string } = {}): ScreenName | null {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (path === '/assign' && params.mode === 'move') return 'move_money_sheet';
  if (path === '/move-money' && params.mode === 'assign') return 'assign_sheet';
  if (path === '/transaction') return params.id ? 'edit_transaction_sheet' : 'add_transaction_sheet';
  if (/^\/envelope\/[^/]+$/.test(path)) return 'envelope_detail';
  return STATIC_ROUTES[path] ?? null;
}
