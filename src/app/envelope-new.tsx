// New envelope sheet. Params: source ('home' | 'settings').
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { MONEY_ERROR_CODES } from '@/components/assign/money-errors';
import { EnvelopeForm, type EnvelopeFormValue } from '@/components/envelopes/EnvelopeForm';
import { Button, SheetScreen } from '@/components/ui';
import { DEFAULT_ENVELOPE_EMOJI } from '@/constants/templates';
import { useEntitlements } from '@/hooks/use-entitlements';
import { useEnvelopeActions, useEnvelopes } from '@/hooks/use-envelopes';
import { useMoney } from '@/hooks/use-format-money';
import { useReportError } from '@/hooks/use-report-error';
import { useT } from '@/hooks/use-t';
import { track, type EnvelopeCreateSource } from '@/lib/analytics';
import { canCreateEnvelope } from '@/lib/entitlements';
import { success } from '@/lib/haptics';
import { requirePro } from '@/lib/navigation/paywall';

export default function NewEnvelopeSheet() {
  const params = useLocalSearchParams<{ source?: string }>();
  const source: EnvelopeCreateSource = params.source === 'settings' ? 'settings' : 'home';
  const t = useT();
  const money = useMoney();
  const actions = useEnvelopeActions();
  const active = useEnvelopes();
  const { isPro } = useEntitlements();
  const { report, alertThrown } = useReportError();
  const [value, setValue] = useState<EnvelopeFormValue>({ name: '', emoji: DEFAULT_ENVELOPE_EMOJI, targetText: '' });
  const [errors, setErrors] = useState<{ name?: string; target?: string }>({});
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const name = value.name.trim();
    const next: typeof errors = {};
    if (name === '') next.name = report('name_empty');
    let targetMinor: number | null = null;
    if (value.targetText.trim() !== '') {
      const parsed = money.parse(value.targetText);
      if (parsed.ok) targetMinor = parsed.minor;
      else next.target = report(MONEY_ERROR_CODES[parsed.error]);
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    const activeCount = active.data?.length ?? 0;
    if (!canCreateEnvelope({ isPro }, activeCount)) {
      requirePro('unlimited_envelopes');
      return;
    }
    setSaving(true);
    try {
      await actions.create({ name, emoji: value.emoji, targetMinor });
      track({
        name: 'envelope_create',
        params: { source, from_template: false, has_target: targetMinor !== null, envelope_count: activeCount + 1 },
      });
      success();
      router.back();
    } catch (e) {
      alertThrown(e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <SheetScreen
      screenName="new_envelope_sheet"
      title={t('envelopes:form.newTitle')}
      onClose={() => router.back()}
      closeAnalyticsId="new_envelope_close"
      footer={
        <Button
          title={t('envelopes:form.create')}
          fullWidth
          elevated
          loading={saving}
          // The free-plan limit check needs the active count: wait until it has loaded.
          disabled={active.data === undefined}
          analyticsId="new_envelope_save"
          onPress={save}
        />
      }>
      <EnvelopeForm
        value={value}
        onChange={(v) => {
          setValue(v);
          setErrors({});
        }}
        nameError={errors.name}
        targetError={errors.target}
        analyticsPrefix="new_envelope"
        autoFocusName
      />
    </SheetScreen>
  );
}
