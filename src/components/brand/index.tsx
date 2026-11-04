// Owned by agent D. The Kuvert mark (envelope with a leaf cutout) drawn from the same
// geometry as the app icon (scripts/generate-brand-assets.ts). STUB until D delivers.
import { View } from 'react-native';

export type BrandMarkProps = { size?: number; accessibilityLabel?: string };

export function BrandMark({ size = 64, accessibilityLabel }: BrandMarkProps) {
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      className="rounded-lg bg-primary"
      style={{ width: size, height: size }}
    />
  );
}
