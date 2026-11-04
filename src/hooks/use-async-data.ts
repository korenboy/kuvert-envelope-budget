// Owned by agent A. Loads data from the backend and reloads when a topic changes.
import { useCallback, useEffect, useRef, useState } from 'react';

import { DataError, type DataTopic } from '@/lib/data';
import { useData } from '@/lib/data/DataProvider';

export type AsyncState<T> = {
  /** undefined until the first load finishes. Kept during reloads (no flicker). */
  data: T | undefined;
  loading: boolean;
  error: DataError | null;
  reload: () => void;
};

export function useAsyncData<T>(
  load: () => Promise<T>,
  topics: readonly DataTopic[],
  deps: readonly unknown[],
): AsyncState<T> {
  const { changes } = useData();
  const [state, setState] = useState<{ data: T | undefined; loading: boolean; error: DataError | null }>({
    data: undefined,
    loading: true,
    error: null,
  });
  const loadRef = useRef(load);
  loadRef.current = load;
  const seq = useRef(0);

  const run = useCallback(() => {
    const id = ++seq.current;
    setState((s) => ({ ...s, loading: true }));
    loadRef.current().then(
      (data) => {
        if (id === seq.current) setState({ data, loading: false, error: null });
      },
      (e: unknown) => {
        if (id === seq.current) {
          setState((s) => ({
            data: s.data,
            loading: false,
            error: e instanceof DataError ? e : new DataError('unknown', String(e)),
          }));
        }
      },
    );
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(run, deps);

  const topicKey = topics.join(',');
  useEffect(() => {
    const wanted = new Set(topicKey.split(','));
    return changes.subscribe((topic) => {
      if (wanted.has(topic)) run();
    });
  }, [changes, run, topicKey]);

  return { ...state, reload: run };
}
