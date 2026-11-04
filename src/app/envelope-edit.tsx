// Edit envelope sheet (name, emoji, target). Params: id.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { MONEY_ERROR_CODES } from '@/components/assign/money-errors';
import { ErrorState, LoadingState } from '@/components/common';
import { EnvelopeForm, type EnvelopeFormValue } from '@/components/envelopes/EnvelopeForm';
import { Button, SheetScreen } from '@/components/ui';
import { useEnvelope, useEnvelopeActions } from '@/hooks/use-envelopes';
import { useMoney } from '@/hooks/use-format-money';
import { useReportError } from '@/hooks/use-report-error';
import { useT } from '@/hooks/use-t';
import { track } from '@/lib/analytics';
import type { Envelope } from '@/lib/data';
import { success } from '@/lib/haptics';

export default function EditEnvelopeSheet() {
  const params = useLocalSearchParams<{ id?: string }>();
  const t = useT();
  const envelope = useEnvelope(typeof params.id === 'string' ? params.id : undefined);
  if (envelope.data === undefined || envelope.data === null) {
    return (
      <SheetScreen screenName="edit_envelope_sheet" title={t('envelopes:form.editTitle')} onClose={() => router.back()} closeAnalyticsId="edit_envelope_close">
        {envelope.data === null ? (
          <ErrorState error={null} code="not_found" />
        ) : envelope.error !== null ? (
          <ErrorState error={envelope.error} onRetry={envelope.reload} />
        ) : (
          <LoadingState />
        )}
      </SheetScreen>
    );
  }
  return <EditForm envelope={envelope.data} />;
}

function EditForm({ envelope }: { envelope: Envelope }) {
  const t = useT();
  const money = useMoney();
  const actions = useEnvelopeActions();
  const { report, alertThrown } = useReportError();
  const [value, setValue] = useState<EnvelopeFormValue>({
    name: envelope.name,
    emoji: envelope.emoji,
    targetText: envelope.targetMinor !== null ? money.toInput(envelope.targetMinor) : '',
  });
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
    const changed = { name: name !== envelope.name, emoji: value.emoji !== envelope.emoji, target: targetMinor !== envelope.targetMinor };
    if (!changed.name && !changed.emoji && !changed.target) {
      router.back();
      return;
    }
    setSaving(true);
    try {
      await actions.update(envelope.id, { name, emoji: value.emoji, targetMinor });
      track({ name: 'envelope_edit', params: { changed_name: changed.name, changed_emoji: changed.emoji, changed_target: changed.target } });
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
      screenName="edit_envelope_sheet"
      title={t('envelopes:form.editTitle')}
      onClose={() => router.back()}
      closeAnalyticsId="edit_envelope_close"
      footer={<Button title={t('common:actions.save')} fullWidth elevated loading={saving} analyticsId="edit_envelope_save" onPress={save} />}>
      <EnvelopeForm
        value={value}
        onChange={(v) => {
          setValue(v);
          setErrors({});
        }}
        nameError={errors.name}
        targetError={errors.target}
        analyticsPrefix="edit_envelope"
      />
    </SheetScreen>
  );
}
