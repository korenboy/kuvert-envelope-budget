// In-memory backend (tests, dev gallery). STUB from P0.5 — agent A replaces it with the
// full implementation (same signature).
import type { DataBackend } from '../backend.ts';
import type { Clock } from '../repositories.ts';
import { DEFAULT_SETTINGS } from '../types.ts';

export type MemoryDataOptions = {
  clock?: Clock;
  /** Artificial latency in ms for every call (makes loading states visible). */
  latencyMs?: number;
  /** Start with the demo seed. */
  seed?: 'empty' | 'demo';
  /** Expose DevControls (default true). */
  dev?: boolean;
};

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function systemClock(): Clock {
  return {
    now: () => Date.now(),
    today: () => {
      const d = new Date();
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    },
    currentMonth: () => {
      const d = new Date();
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
    },
  };
}

export function createMemoryData(options: MemoryDataOptions = {}): DataBackend {
  const clock = options.clock ?? systemClock();
  const never = async (): Promise<never> => {
    throw new Error('memory backend stub: not implemented yet');
  };
  return {
    kind: 'memory',
    clock,
    envelopes: {
      list: async () => [],
      get: async () => null,
      create: never,
      createMany: never,
      update: never,
      reorder: async () => {},
      archive: never,
      unarchive: never,
      delete: never,
    },
    transactions: {
      listByMonth: async () => [],
      listAll: async () => [],
      get: async () => null,
      create: never,
      update: never,
      delete: never,
      recentPayees: async () => [],
      recentEnvelopeIds: async () => [],
    },
    assignments: { listAll: async () => [], assign: never, move: never, delete: never },
    payeeRules: { lookup: async () => null, list: async () => [] },
    settings: { get: async () => ({ ...DEFAULT_SETTINGS }), set: async () => {} },
    budget: { load: async () => ({ envelopes: [], transactions: [], assignments: [] }) },
    changes: { subscribe: () => () => {} },
    dev: options.dev === false ? null : { reset: async () => {}, seedDemo: async () => {} },
  };
}
