import { View } from 'react-native';

import { joinClauses } from '@/lib/i18n';
import { AmountField, MoneyText } from '@/components/common';
import { AppText, Button, Card, Icon, IconTile } from '@/components/ui';
import { useMoney } from '@/hooks/use-format-money';
import { errorMessageKey, useT } from '@/hooks/use-t';
import type { Id, MinorUnits } from '@/lib/data';

import { MONEY_ERROR_CODES } from './money-errors';
import type { AssignDrafts, AssignNotice } from './use-assign-drafts';

/** Live Ready to Assign at the top of the Assign sheet (announced when it changes). */
export function RtaBanner({ amountMinor }: { amountMinor: MinorUnits }) {
  const t = useT();
  const money = useMoney();
  const negative = amountMinor < 0;
  return (
    <View
      accessible
      accessibilityLiveRegion="polite"
      accessibilityLabel={joinClauses([t('envelopes:readyToAssign'), money.format(amountMinor)])}
      className={`mx-screen mb-1 flex-row items-center gap-3 rounded-md px-4 py-3 ${negative ? 'bg-danger-soft' : 'bg-primary-soft'}`}>
      <View className="flex-1">
        <AppText variant="caption" weight="semibold" tone={negative ? 'danger' : 'primary'}>
          {t('envelopes:readyToAssign')}
        </AppText>
        {negative ? (
          <AppText variant="caption" tone="danger">
            {t('envelopes:rtaNegativeHint')}
          </AppText>
        ) : null}
      </View>
      <MoneyText minor={amountMinor} variant="title" tone={negative ? 'danger' : 'primary'} maxFontSizeMultiplier={1.4} />
    </View>
  );
}

const NOTICE_KEY = {
  no_money: 'assign:notice.noMoney',
  already_funded: 'assign:notice.alreadyFunded',
  partial: 'assign:notice.partial',
} as const;

export function AssignNoticeText({ notice }: { notice: AssignNotice }) {
  const t = useT();
  if (notice === null) return null;
  return (
    <Card tone={notice === 'already_funded' ? 'muted' : 'warning'} className="flex-row items-start gap-2">
      <Icon name="info" size={18} color={notice === 'already_funded' ? 'textMuted' : 'warning'} />
      <AppText variant="callout" className="flex-1" accessibilityLiveRegion="polite">
        {t(NOTICE_KEY[notice])}
      </AppText>
    </Card>
  );
}

export type AssignRowsProps = {
  editor: AssignDrafts;
  /** Envelope shown first (opened from an envelope). */
  focusId?: Id;
  analyticsPrefix: string;
  /** Hide "Fill to target" (onboarding has no targets yet). */
  hideTargets?: boolean;
};

/** One row per envelope: available (live), target, amount field and "Fill to target". */
export function AssignRows({ editor, focusId, analyticsPrefix, hideTargets = false }: AssignRowsProps) {
  const t = useT();
  const money = useMoney();
  const items = [...editor.preview.envelopes];
  if (focusId !== undefined) items.sort((a, b) => (a.envelope.id === focusId ? -1 : b.envelope.id === focusId ? 1 : 0));

  return (
    <Card className="py-1">
      {items.map((item, index) => {
        const id = item.envelope.id;
        const error = editor.invalid[id];
        const errorText = error !== undefined ? t(errorMessageKey(MONEY_ERROR_CODES[error])) : undefined;
        const hasTarget = !hideTargets && item.targetMinor !== null;
        return (
          <View key={id} className={`gap-2 py-3 ${index > 0 ? 'border-t border-divider' : ''}`}>
            <View className="flex-row flex-wrap items-center gap-3">
              <IconTile emoji={item.envelope.emoji} tone={item.overspent ? 'danger' : 'accent'} />
              <View className="min-w-[120px] flex-1 gap-0.5">
                <AppText weight="medium">{item.envelope.name}</AppText>
                <AppText variant="caption" muted tabular tone={item.availableMinor < 0 ? 'danger' : 'muted'}>
                  {t('assign:available', { amount: money.format(item.availableMinor) })}
                </AppText>
              </View>
              <AmountField
                size="inline"
                label={t('assign:amountFor', { name: item.envelope.name })}
                hideLabel
                value={editor.drafts[id] ?? ''}
                onChangeText={(text) => editor.setDraft(id, text)}
                errorText={errorText}
              />
            </View>
            {errorText !== undefined ? (
              <AppText variant="caption" tone="danger">
                {errorText}
              </AppText>
            ) : null}
            {hasTarget ? (
              <View className="flex-row flex-wrap items-center justify-between gap-2 ps-[52px]">
                <AppText variant="caption" muted tabular className="shrink">
                  {item.toTargetMinor > 0
                    ? t('assign:targetLeft', { target: money.format(item.targetMinor ?? 0), left: money.format(item.toTargetMinor) })
                    : t('assign:targetMet', { target: money.format(item.targetMinor ?? 0) })}
                </AppText>
                {item.toTargetMinor > 0 ? (
                  <Button
                    title={t('assign:fillToTarget')}
                    size="sm"
                    variant="secondary"
                    icon="target"
                    analyticsId={`${analyticsPrefix}_fill_to_target`}
                    accessibilityLabel={t('assign:fillToTargetNamed', { name: item.envelope.name })}
                    onPress={() => editor.fillOne(id)}
                  />
                ) : null}
              </View>
            ) : null}
          </View>
        );
      })}
    </Card>
  );
}
