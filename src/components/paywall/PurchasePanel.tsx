// Unlock button (price from RevenueCat, never hard-coded), Restore Purchases, status messages
// and the Privacy Policy / Terms of Use links Apple requires on a paywall.
import { View } from 'react-native';

import { AppText, Button, Card } from '@/components/ui';
import { errorMessageKey } from '@/hooks/use-t';
import type { AppErrorCode } from '@/lib/errors';
import type { ProProduct } from '@/lib/purchases/types';

import { usePaywallT } from './use-paywall-t';

export type PurchasePanelProps = {
  product: ProProduct | null;
  /** Offerings failed: show the message and a retry button instead of the price. */
  productErrorCode: AppErrorCode | null;
  busy: 'purchase' | 'restore' | 'reload' | null;
  pending: boolean;
  errorCode: AppErrorCode | null;
  onPurchase: () => void;
  onRestore: () => void;
  onRetryProduct: () => void;
  onPrivacy: () => void;
  onTerms: () => void;
};

export function PurchasePanel({
  product,
  productErrorCode,
  busy,
  pending,
  errorCode,
  onPurchase,
  onRestore,
  onRetryProduct,
  onPrivacy,
  onTerms,
}: PurchasePanelProps) {
  const t = usePaywallT();
  const message = errorCode ?? productErrorCode;

  return (
    <View className="gap-3">
      {pending ? (
        <Card outlined tone="muted" className="gap-1" accessibilityLiveRegion="polite">
          <AppText weight="semibold">{t('paywall:pending.title')}</AppText>
          <AppText variant="callout" muted>
            {t('paywall:pending.body')}
          </AppText>
        </Card>
      ) : null}
      {message !== null ? (
        <AppText variant="callout" tone="danger" className="text-center" accessibilityLiveRegion="polite">
          {t(errorMessageKey(message))}
        </AppText>
      ) : null}

      {product !== null ? (
        <Button
          title={t('paywall:unlock', { price: product.priceString })}
          analyticsId="paywall_unlock"
          icon="crown"
          elevated
          fullWidth
          loading={busy === 'purchase'}
          disabled={busy !== null}
          onPress={onPurchase}
        />
      ) : productErrorCode !== null ? (
        <Button
          title={t('paywall:retryPrice')}
          analyticsId="paywall_retry_price"
          icon="refresh-cw"
          fullWidth
          loading={busy === 'reload'}
          disabled={busy !== null}
          onPress={onRetryProduct}
        />
      ) : (
        <Button title={t('paywall:loadingPrice')} analyticsId="paywall_unlock" fullWidth loading onPress={onPurchase} />
      )}

      <AppText variant="caption" muted className="text-center">
        {t('paywall:oneTime')}
      </AppText>

      <Button
        title={t('paywall:restore')}
        analyticsId="paywall_restore"
        variant="ghost"
        fullWidth
        loading={busy === 'restore'}
        disabled={busy !== null}
        onPress={onRestore}
      />

      <View className="flex-row items-center justify-center gap-2">
        <Button title={t('paywall:privacy')} analyticsId="paywall_privacy" variant="ghost" size="sm" onPress={onPrivacy} />
        <View className="h-1 w-1 rounded-full bg-text-muted" accessibilityElementsHidden importantForAccessibility="no" />
        <Button title={t('paywall:terms')} analyticsId="paywall_terms" variant="ghost" size="sm" onPress={onTerms} />
      </View>
    </View>
  );
}
