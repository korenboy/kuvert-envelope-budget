import { MoneyText } from '@/components/common';
import { IconTile, ListRow } from '@/components/ui';
import { DEFAULT_ENVELOPE_EMOJI } from '@/constants/templates';
import { useToday } from '@/hooks/use-clock';
import { useMoney } from '@/hooks/use-format-money';
import { useT } from '@/hooks/use-t';
import type { Envelope, Transaction } from '@/lib/data';
import { appLanguage, deviceLocaleTag, joinClauses } from '@/lib/i18n';
import { isRtlLanguage } from '@/lib/i18n/languages';
import { formatDateLabel } from '@/lib/time';

export type TransactionRowProps = {
  transaction: Transaction;
  envelope: Envelope | undefined;
  divider?: boolean;
  onPress: () => void;
  analyticsId: string;
  /** Hide the envelope name (envelope detail lists). */
  hideEnvelope?: boolean;
};

/** A transaction: emoji (or income icon), payee/envelope, date, amount (− expense, + income). */
export function TransactionRow({ transaction: tx, envelope, divider = false, onPress, analyticsId, hideEnvelope = false }: TransactionRowProps) {
  const t = useT();
  const money = useMoney();
  const today = useToday();
  const income = tx.kind === 'income';
  const envelopeName = envelope?.name ?? t('transactions:unknownEnvelope');
  const title = tx.payee ?? (income ? t('transactions:income') : envelopeName);
  const date = formatDateLabel(tx.date, deviceLocaleTag(), Number(today.slice(0, 4)));
  const parts = [income ? (tx.payee !== null ? t('transactions:income') : null) : hideEnvelope ? null : tx.payee !== null ? envelopeName : null, date, tx.note];
  // A subtitle that starts with a Latin envelope name would turn left to right and scramble an Arabic date: U+200F keeps it RTL.
  const subtitle = (isRtlLanguage(appLanguage) ? '\u200F' : '') + parts.filter((p): p is string => p !== null && p !== '').join(' · ');
  const amount = money.format(income ? tx.amountMinor : -tx.amountMinor, { signed: income });
  return (
    <ListRow
      divider={divider}
      leading={income ? <IconTile icon="piggy-bank" tone="primary" /> : <IconTile emoji={envelope?.emoji ?? DEFAULT_ENVELOPE_EMOJI} tone="accent" />}
      title={title}
      subtitle={subtitle}
      trailing={<MoneyText minor={income ? tx.amountMinor : -tx.amountMinor} signed={income} tone={income ? 'success' : 'default'} weight="semibold" />}
      analyticsId={analyticsId}
      onPress={onPress}
      accessibilityLabel={joinClauses([title, amount, subtitle])}
      accessibilityHint={t('transactions:editHint')}
    />
  );
}
