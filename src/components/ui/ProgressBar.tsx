import { View } from 'react-native';

export type ProgressBarTone = 'primary' | 'success' | 'warning' | 'danger' | 'accent';

export type ProgressBarProps = {
  /** 0 to 1; values outside are clamped. */
  value: number;
  tone?: ProgressBarTone;
  /** Screen reader name. Leave it out when a parent element already announces the value. */
  accessibilityLabel?: string;
};

const FILL_CLASS: Record<ProgressBarTone, string> = {
  primary: 'bg-primary',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  accent: 'bg-accent',
};

/** A 6pt rounded track with a fill that grows from the start side; a `progressbar` for VoiceOver. */
export function ProgressBar({ value, tone = 'primary', accessibilityLabel }: ProgressBarProps) {
  const percent = Math.round(Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0)) * 100);
  return (
    <View
      accessible={accessibilityLabel !== undefined}
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: percent }}
      importantForAccessibility={accessibilityLabel === undefined ? 'no-hide-descendants' : 'auto'}
      className="h-[6px] overflow-hidden rounded-full bg-track">
      <View className={`h-[6px] rounded-full ${FILL_CLASS[tone]}`} style={{ width: `${percent}%` }} />
    </View>
  );
}
