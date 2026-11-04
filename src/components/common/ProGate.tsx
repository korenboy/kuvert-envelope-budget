import { useCallback, type ReactNode } from 'react';
import { View } from 'react-native';

import { AppText, Card, Icon, ProBadge } from '@/components/ui';
import { useEntitlements } from '@/hooks/use-entitlements';
import { useT } from '@/hooks/use-t';
import type { Feature } from '@/lib/entitlements';
import { requirePro } from '@/lib/navigation/paywall';

/** Runs `action` when the feature is unlocked, else logs pro_feature_blocked and opens the paywall. */
export function useProAction(feature: Feature): (action: () => void) => void {
  const { hasFeature } = useEntitlements();
  return useCallback(
    (action: () => void) => {
      if (hasFeature(feature)) action();
      else requirePro(feature);
    },
    [hasFeature, feature],
  );
}

type ProGateProps = {
  feature: Feature;
  /** Rendered when the feature is unlocked. */
  children: ReactNode;
  /** Label of the locked row. */
  lockedLabel: string;
  /** Optional second line of the locked row. */
  lockedHint?: string;
};

/**
 * Wraps a Pro feature. Unlocked: the content. Locked: a row with a Pro badge; tapping it
 * calls requirePro(feature) (pro_feature_blocked + paywall with the feature's source).
 */
export function ProGate({ feature, children, lockedLabel, lockedHint }: ProGateProps) {
  const { hasFeature } = useEntitlements();
  const t = useT();
  if (hasFeature(feature)) return <>{children}</>;
  return (
    <Card
      outlined
      tone="muted"
      analyticsId={`pro_gate_${feature}`}
      onPress={() => requirePro(feature)}
      accessibilityLabel={`${lockedLabel}, ${t('common:pro')}`}
      accessibilityHint={t('common:proHint')}
      className="flex-row items-center gap-3">
      <Icon name="lock" size={18} color="textMuted" />
      <View className="flex-1 gap-0.5">
        <AppText weight="medium">{lockedLabel}</AppText>
        {lockedHint !== undefined ? (
          <AppText variant="caption" muted>
            {lockedHint}
          </AppText>
        ) : null}
      </View>
      <ProBadge label={t('common:pro')} locked />
    </Card>
  );
}
