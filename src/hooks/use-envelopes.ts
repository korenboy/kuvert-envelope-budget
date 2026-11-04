// Owned by agent A. Envelope lists and writes.
import { useMemo } from 'react';

import type { Envelope, EnvelopeRepository, Id } from '@/lib/data';
import { useData } from '@/lib/data/DataProvider';

import { useAsyncData, type AsyncState } from './use-async-data';

export function useEnvelopes(options?: { includeArchived?: boolean }): AsyncState<Envelope[]> {
  const { envelopes } = useData();
  const includeArchived = options?.includeArchived ?? false;
  return useAsyncData(() => envelopes.list({ includeArchived }), ['envelopes'], [envelopes, includeArchived]);
}

export function useArchivedEnvelopes(): AsyncState<Envelope[]> {
  const state = useEnvelopes({ includeArchived: true });
  const data = useMemo(() => state.data?.filter((e) => e.archivedAt !== null), [state.data]);
  return { ...state, data };
}

export function useEnvelope(id: Id | undefined): AsyncState<Envelope | null> {
  const { envelopes } = useData();
  return useAsyncData(async () => (id ? envelopes.get(id) : null), ['envelopes'], [envelopes, id]);
}

/** create / createMany / update / reorder / archive / unarchive / delete (reject with DataError). */
export function useEnvelopeActions(): EnvelopeRepository {
  return useData().envelopes;
}
