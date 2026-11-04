// Payee normalization for learned payee rules (SPEC §6 payee_rules). Idea from CoupleLess
// shopping/catalog/normalize.ts, without the Hebrew-specific steps. Pure module.

const BIDI_CONTROLS = /[؜‎‏‪-‮⁦-⁩]/g;
// Combining diacritical marks left after NFD decomposition ("Café" → "Cafe").
const COMBINING_MARKS = /[̀-ͯ]/g;
// Apostrophes in every spelling are removed ("Trader Joe's" = "Trader Joe’s" = "Trader Joes").
const APOSTROPHES = /['’‘`´]/g;
const SPACES = /\s+/g;

function stripDiacritics(text: string): string {
  try {
    return text.normalize('NFD').replace(COMBINING_MARKS, '');
  } catch {
    return text;
  }
}

/**
 * The comparable key of a payee: lowercase, trimmed, single spaces, no diacritics, no
 * apostrophes or invisible direction marks. '' for an empty payee. Idempotent.
 */
export function normalizePayee(text: string): string {
  return stripDiacritics(text.replace(BIDI_CONTROLS, ''))
    .replace(APOSTROPHES, '')
    .toLowerCase()
    .replace(SPACES, ' ')
    .trim();
}
