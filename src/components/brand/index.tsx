// The Kuvert mark (envelope sealed with a kraft leaf) drawn from the same geometry as the app
// icon and splash (src/lib/brand/svg.ts, rendered by scripts/generate-brand-assets.ts).
// Never redraw or recolor it elsewhere.
import Svg, { Path, Rect } from 'react-native-svg';

import { MARK_VIEWBOX_SIZE, markShapes, type MarkVariant } from '@/lib/brand/svg';

export type BrandMarkProps = {
  /** Width and height in pt. Legible down to 29 (Settings icon size). */
  size?: number;
  accessibilityLabel?: string;
  /** `mark` (default): rounded green tile, for paper backgrounds. `icon`: full-bleed square. */
  variant?: MarkVariant;
};

export function BrandMark({ size = 64, accessibilityLabel, variant = 'mark' }: BrandMarkProps) {
  const v = MARK_VIEWBOX_SIZE;
  return (
    <Svg
      width={size}
      height={size}
      viewBox={`0 0 ${v} ${v}`}
      accessible={accessibilityLabel !== undefined}
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}>
      {markShapes(variant).map((shape, index) =>
        shape.kind === 'rect' ? (
          <Rect
            key={index}
            x={shape.x}
            y={shape.y}
            width={shape.width}
            height={shape.height}
            rx={shape.rx}
            fill={shape.fill}
          />
        ) : (
          <Path
            key={index}
            d={shape.d}
            fill={shape.fill}
            stroke={shape.stroke}
            strokeWidth={shape.strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ),
      )}
    </Svg>
  );
}
