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

/**
 * Runs `load` on mount, whenever `deps` change and whenever one of `topics` is emitted by the
 * backend's ChangeFeed. Previous data stays visible while reloading; only the latest request
 * can set state (older responses are dropped), and nothing is set after unmount.
 */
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
  const mounted = useRef(true);

  const run = useCallback(() => {
    const id = ++seq.current;
    setState((s) => (s.loading ? s : { ...s, loading: true }));
    let promise: Promise<T>;
    try {
      promise = loadRef.current();
    } catch (e) {
      promise = Promise.reject(e);
    }
    promise.then(
      (data) => {
        if (mounted.current && id === seq.current) setState({ data, loading: false, error: null });
      },
      (e: unknown) => {
        if (mounted.current && id === seq.current) {
          setState((s) => ({
            data: s.data,
            loading: false,
            error: e instanceof DataError ? e : new DataError('unknown', String(e)),
          }));
        }
      },
    );
  }, []);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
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
