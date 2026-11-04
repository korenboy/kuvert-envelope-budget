// In-memory backend (tests, dev gallery). systemClock lives in src/lib/time/clock.ts and is
// re-exported here so existing imports keep working.
export { createMemoryData, type MemoryDataOptions } from './memory-data.ts';
export { systemClock } from '../../time/clock.ts';
