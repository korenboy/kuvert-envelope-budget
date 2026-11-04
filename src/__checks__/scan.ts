/// <reference types="node" />
// Helpers for the repository checks in src/__checks__ (node --test only, never bundled).
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Repository root. */
export const ROOT = fileURLToPath(new URL('../../', import.meta.url));

export type SourceFile = { path: string; text: string; code: string };

/** Repository-relative path with forward slashes. */
export function rel(absolute: string): string {
  return relative(ROOT, absolute).split(sep).join('/');
}

/** All .ts/.tsx files under `dir` (repository-relative), without tests and these checks. */
export function sourceFiles(dir: string): SourceFile[] {
  const out: SourceFile[] = [];
  const walk = (absolute: string) => {
    for (const entry of readdirSync(absolute, { withFileTypes: true })) {
      const child = join(absolute, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === 'node_modules' || entry.name === '__checks__') continue;
        walk(child);
      } else if (/\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) && !entry.name.endsWith('.d.ts')) {
        const text = readFileSync(child, 'utf8');
        out.push({ path: rel(child), text, code: stripComments(text) });
      }
    }
  };
  walk(join(ROOT, dir));
  return out.sort((a, b) => a.path.localeCompare(b.path));
}

/**
 * Removes // and /* *\/ comments but keeps strings and line breaks (so line numbers stay
 * correct). Quote-aware; single/double-quoted strings end at a line break, which limits the
 * damage of an apostrophe in JSX text.
 */
export function stripComments(text: string): string {
  let out = '';
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    const next = text[i + 1];
    if (c === '/' && next === '/') {
      while (i < text.length && text[i] !== '\n') i++;
    } else if (c === '/' && next === '*') {
      i += 2;
      while (i < text.length && !(text[i] === '*' && text[i + 1] === '/')) {
        if (text[i] === '\n') out += '\n';
        i++;
      }
      i += 2;
    } else if (c === '"' || c === "'" || c === '`') {
      const start = i;
      i++;
      while (i < text.length && text[i] !== c) {
        if (text[i] === '\\') i++;
        else if (text[i] === '\n' && c !== '`') break;
        i++;
      }
      i++;
      out += text.slice(start, i);
    } else {
      out += c;
      i++;
    }
  }
  return out;
}

/** 1-based line of a character offset. */
export function lineOf(text: string, index: number): number {
  let line = 1;
  for (let i = 0; i < index && i < text.length; i++) if (text[i] === '\n') line++;
  return line;
}
