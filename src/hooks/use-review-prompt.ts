// Owned by agent B. Asks for an App Store rating after the Nth transaction, at most once per
// REVIEW_PROMPT_MIN_INTERVAL_MS (persisted in settings.lastReviewPromptAt).
import * as StoreReview from 'expo-store-review';
import { useCallback } from 'react';

import { REVIEW_PROMPT_AFTER_TRANSACTIONS, REVIEW_PROMPT_MIN_INTERVAL_MS } from '@/constants/app';
import { breadcrumb, track } from '@/lib/analytics';

import { useSettings } from './use-settings';

/** Pure decision (exported for reuse). */
export function shouldPromptForReview(transactionCount: number, lastPromptAt: number | null, now: number): boolean {
  if (transactionCount < REVIEW_PROMPT_AFTER_TRANSACTIONS) return false;
  return lastPromptAt === null || now - lastPromptAt >= REVIEW_PROMPT_MIN_INTERVAL_MS;
}

export function useReviewPrompt(): (transactionCount: number) => Promise<void> {
  const settings = useSettings();
  const last = settings.data?.lastReviewPromptAt ?? null;
  const loaded = settings.data !== undefined;
  const set = settings.set;
  return useCallback(
    async (transactionCount: number) => {
      // Epoch ms for an interval check (not a calendar date), so Date.now() is fine here.
      const now = Date.now();
      if (!loaded || !shouldPromptForReview(transactionCount, last, now)) return;
      try {
        if (!(await StoreReview.isAvailableAsync())) return;
        await set('lastReviewPromptAt', now);
        track({ name: 'rate_prompt_shown', params: { trigger: 'transactions_milestone' } });
        await StoreReview.requestReview();
      } catch {
        breadcrumb('review_prompt_failed');
      }
    },
    [last, loaded, set],
  );
}
