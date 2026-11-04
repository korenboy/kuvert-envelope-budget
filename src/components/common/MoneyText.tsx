import { AppText, type AppTextProps } from '@/components/ui';
import { useMoney } from '@/hooks/use-format-money';
import type { MinorUnits } from '@/lib/data';

export type MoneyTextProps = Omit<AppTextProps, 'children' | 'tabular'> & {
  minor: MinorUnits;
  /** Use the danger tone when the amount is negative. */
  dangerWhenNegative?: boolean;
  /** Prefix positive amounts with "+". */
  signed?: boolean;
  /** Show the amount as an outflow ("−$12.00") although `minor` is positive. */
  negate?: boolean;
};

/** A money amount in the budget currency: formatted with formatMoney, tabular digits, read correctly by VoiceOver. */
export function MoneyText({ minor, dangerWhenNegative = false, signed = false, negate = false, tone, ...props }: MoneyTextProps) {
  const money = useMoney();
  const value = negate ? -minor : minor;
  const text = money.format(value, { signed });
  const resolvedTone = dangerWhenNegative && value < 0 ? 'danger' : tone;
  return (
    <AppText tabular tone={resolvedTone} accessibilityLabel={props.accessibilityLabel ?? text} {...props}>
      {text}
    </AppText>
  );
}
