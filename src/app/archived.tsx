// Settings → Archived envelopes (restore).
import { router } from 'expo-router';
import { View } from 'react-native';

import { ErrorState, SkeletonRows } from '@/components/common';
import { AppText, Button, Card, EmptyState, IconButton, IconTile, ListRow, Screen, ScreenScroll } from '@/components/ui';
import { useArchivedEnvelopes, useEnvelopeActions, useEnvelopes } from '@/hooks/use-envelopes';
import { useOncePerKey } from '@/hooks/use-once';
import { useReportError } from '@/hooks/use-report-error';
import { useT } from '@/hooks/use-t';
import { isEnvelopesOverThreshold, track } from '@/lib/analytics';
import { success } from '@/lib/haptics';

export default function ArchivedEnvelopes() {
  const t = useT();
  const archived = useArchivedEnvelopes();
  const active = useEnvelopes();
  const actions = useEnvelopeActions();
  const { alertThrown } = useReportError();

  useOncePerKey('archived', archived.data !== undefined, () => track({ name: 'archived_view', params: { count: archived.data?.length ?? 0 } }));

  const restore = async (id: string) => {
    try {
      await actions.unarchive(id);
      track({ name: 'envelope_unarchive' });
      if (active.data !== undefined && isEnvelopesOverThreshold(active.data.length + 1)) {
        track({ name: 'feature_used', params: { feature: 'envelopes_over_10' } });
      }
      success();
    } catch (e) {
      alertThrown(e);
    }
  };

  return (
    <Screen screenName="archived_envelopes">
      <View className="flex-row items-center gap-3">
        <IconButton
          icon="chevron-back"
          variant="soft"
          color="primary"
          analyticsId="archived_back"
          accessibilityLabel={t('common:actions.back')}
          onPress={() => router.back()}
        />
        <AppText variant="title" accessibilityRole="header" className="flex-1">
          {t('settings:archived.title')}
        </AppText>
      </View>
      <ScreenScroll>
        {archived.data === undefined ? (
          archived.error !== null ? (
            <ErrorState error={archived.error} onRetry={archived.reload} />
          ) : (
            <SkeletonRows count={3} />
          )
        ) : archived.data.length === 0 ? (
          <Card>
            <EmptyState icon="archive" title={t('settings:archived.emptyTitle')} body={t('settings:archived.emptyBody')} />
          </Card>
        ) : (
          <>
            <AppText muted>{t('settings:archived.intro')}</AppText>
            <Card className="py-1">
              {archived.data.map((envelope, index) => (
                <ListRow
                  key={envelope.id}
                  divider={index > 0}
                  leading={<IconTile emoji={envelope.emoji} tone="accent" />}
                  title={envelope.name}
                  trailing={
                    <Button
                      title={t('settings:archived.restore')}
                      size="sm"
                      variant="secondary"
                      icon="archive-restore"
                      analyticsId="archived_restore"
                      accessibilityLabel={t('settings:archived.restoreNamed', { name: envelope.name })}
                      onPress={() => void restore(envelope.id)}
                    />
                  }
                />
              ))}
            </Card>
          </>
        )}
      </ScreenScroll>
    </Screen>
  );
}
