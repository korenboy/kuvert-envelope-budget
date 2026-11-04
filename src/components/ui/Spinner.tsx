import { ActivityIndicator, View } from 'react-native';

import { colors } from '@/constants/theme';

import { AppText } from './AppText';

/** A centered spinner with an optional label (announced as busy). `compact` fits in a row. */
export function Spinner({ label, compact = false }: { label?: string; compact?: boolean }) {
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityState={{ busy: true }}
      className={`items-center justify-center gap-3 ${compact ? '' : 'py-10'}`}>
      <ActivityIndicator color={colors.primary} />
      {label !== undefined ? (
        <AppText variant="caption" muted>
          {label}
        </AppText>
      ) : null}
    </View>
  );
}

/** A grey placeholder block for skeleton rows (decorative). */
export function SkeletonBlock({ className = '' }: { className?: string }) {
  return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" className={`rounded-sm bg-track ${className}`} />;
}
