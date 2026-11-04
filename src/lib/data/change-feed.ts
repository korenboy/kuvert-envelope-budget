// ChangeFeed implementation shared by the memory and SQLite backends. Pure module.
import type { ChangeFeed } from './repositories.ts';
import type { DataTopic } from './types.ts';

export const ALL_TOPICS: readonly DataTopic[] = ['envelopes', 'transactions', 'assignments', 'payee_rules', 'settings'];

export type ChangeEmitter = {
  feed: ChangeFeed;
  /** Notifies listeners once per distinct topic. A throwing listener does not stop the others. */
  emit(...topics: DataTopic[]): void;
};

export function createChangeEmitter(): ChangeEmitter {
  const listeners = new Set<(topic: DataTopic) => void>();
  return {
    feed: {
      subscribe(listener) {
        listeners.add(listener);
        return () => {
          listeners.delete(listener);
        };
      },
    },
    emit(...topics) {
      for (const topic of new Set(topics)) {
        for (const listener of [...listeners]) {
          try {
            listener(topic);
          } catch {
            // A broken subscriber must not break the write that already succeeded.
          }
        }
      }
    },
  };
}

/** Runs async tasks one at a time, in call order (a failed task does not block the next). */
export function createSerialQueue(): <T>(task: () => Promise<T>) => Promise<T> {
  let tail: Promise<unknown> = Promise.resolve();
  return <T>(task: () => Promise<T>): Promise<T> => {
    const result = tail.then(() => task());
    tail = result.catch(() => undefined);
    return result;
  };
}
