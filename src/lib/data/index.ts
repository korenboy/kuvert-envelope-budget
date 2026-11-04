// Data layer entry. Screens use src/hooks, never this module's implementations directly.
export { DataError, isDataError } from './repositories.ts';
export type * from './repositories.ts';
export type * from './types.ts';
export type { DataBackend } from './backend.ts';
export {
  DEFAULT_SETTINGS,
  MAX_AMOUNT_MINOR,
  MAX_ENVELOPE_NAME_LENGTH,
  MAX_NOTE_LENGTH,
  MAX_PAYEE_LENGTH,
  MIN_AMOUNT_MINOR,
  SETTING_STORAGE_KEYS,
} from './types.ts';
