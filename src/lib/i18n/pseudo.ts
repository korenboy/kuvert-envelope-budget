// Pseudo-localization: turns the English resources into accented, longer text so a developer
// can see untranslated or clipped strings without any real translation. Pure module.
// `en-XA`: accents + ~40% longer + [brackets] (a missing closing bracket means clipped text).
// `en-XB`: the same, wrapped in right-to-left marks; it is used with a forced RTL layout.

const ACCENTS: Readonly<Record<string, string>> = {
  a: 'à', b: 'ƀ', c: 'ç', d: 'ð', e: 'é', f: 'ƒ', g: 'ĝ', h: 'ĥ', i: 'î', j: 'ĵ', k: 'ķ', l: 'ļ', m: 'ɱ',
  n: 'ñ', o: 'ö', p: 'þ', q: 'ǫ', r: 'ŕ', s: 'š', t: 'ţ', u: 'û', v: 'ṽ', w: 'ŵ', x: 'ẋ', y: 'ý', z: 'ž',
  A: 'Å', B: 'Ɓ', C: 'Ç', D: 'Ð', E: 'É', F: 'Ƒ', G: 'Ĝ', H: 'Ĥ', I: 'Î', J: 'Ĵ', K: 'Ķ', L: 'Ļ', M: 'Ṁ',
  N: 'Ñ', O: 'Ö', P: 'Þ', Q: 'Ǫ', R: 'Ŕ', S: 'Š', T: 'Ţ', U: 'Û', V: 'Ṽ', W: 'Ŵ', X: 'Ẋ', Y: 'Ý', Z: 'Ž',
};

/** Filler appended to reach the target length; accented lorem ipsum, word by word. */
const FILLER = ['lörém', 'ïpsüm', 'dölör', 'sït', 'åmét', 'çönséçtétür', 'ådïpïscïñg', 'élït'];

/** i18next placeholders and nested lookups must survive untouched. */
const PROTECTED = /\{\{[^}]*\}\}|\$t\([^)]*\)/g;

const RLM = '‏';

export type PseudoMode = 'accented' | 'rtl';

function accent(text: string): string {
  let out = '';
  for (const ch of text) out += ACCENTS[ch] ?? ch;
  return out;
}

function filler(length: number): string {
  let out = '';
  for (let i = 0; out.length < length; i += 1) out += ` ${FILLER[i % FILLER.length]}`;
  return out;
}

/** One string. Empty strings stay empty; placeholders like `{{count}}` are kept as they are. */
export function pseudoLocalize(text: string, mode: PseudoMode = 'accented', expansion = 0.4): string {
  if (text === '') return text;
  let result = '';
  let last = 0;
  for (const match of text.matchAll(PROTECTED)) {
    const index = match.index ?? 0;
    result += accent(text.slice(last, index)) + match[0];
    last = index + match[0].length;
  }
  result += accent(text.slice(last));
  const visible = text.replace(PROTECTED, '').length;
  const body = `${result}${filler(Math.max(3, Math.ceil(visible * expansion)))}`;
  return mode === 'rtl' ? `${RLM}[${body}]${RLM}` : `[${body}]`;
}

/** A whole resource tree (namespace → keys → strings), same shape in and out. */
export function pseudoLocalizeResources<T>(node: T, mode: PseudoMode = 'accented'): T {
  if (typeof node === 'string') return pseudoLocalize(node, mode) as T;
  if (node !== null && typeof node === 'object' && !Array.isArray(node)) {
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(node)) out[key] = pseudoLocalizeResources(value, mode);
    return out as T;
  }
  return node;
}
