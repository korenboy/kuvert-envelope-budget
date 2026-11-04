/// <reference types="node" />
// UI lint rules from CLAUDE.md that TypeScript cannot enforce:
// 1. `analyticsId` literals in src/app and feature components are stable snake_case ≤ 40 chars
//    (they become `button_id` in Firebase). The design system (src/components/ui) only forwards ids.
// 2. No hard-coded hex colors in src/app and feature components: use Tailwind classes or
//    `colors` from @/constants/theme (brand artwork in src/components/brand is exempt).
// 3. Logical properties only (LTR now, ready for RTL): no left-/right-/ml-/mr-/pl-/pr- classes
//    and no marginLeft/marginRight/paddingLeft/paddingRight styles in src/app and src/components.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { lineOf, sourceFiles, type SourceFile } from './scan.ts';

const ANALYTICS_ID = /^[a-z][a-z0-9_]*$/;
const MAX_ID_LENGTH = 40;

const uiFiles = [...sourceFiles('src/app'), ...sourceFiles('src/components')];
const isDesignSystem = (f: SourceFile) => f.path.startsWith('src/components/ui/');
const isBrand = (f: SourceFile) => f.path.startsWith('src/components/brand/');
const featureFiles = uiFiles.filter((f) => !isDesignSystem(f) && !isBrand(f));

const report = (title: string, problems: string[]) => `${title}:\n  ${problems.join('\n  ')}`;

/** analyticsId="x", analyticsId={'x'}, analyticsId={`x_${y}`}, { analyticsId: 'x' }. */
export function findAnalyticsIds(code: string): { id: string; index: number }[] {
  const re = /analyticsId\s*(?:=\s*\{?|:)\s*(['"`])((?:(?!\1)[^\\\n]|\\.)*)\1/g;
  return [...code.matchAll(re)].map((m) => ({ id: m[2], index: m.index ?? 0 }));
}

const HEX = /(?<![\w&])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/g;
const PHYSICAL_CLASS =
  /(?<=^|[\s'"`:{!])-?(?:left|right|ml|mr|pl|pr)-(?:\d+(?:\.\d+)?(?:\/\d+)?|px|auto|full|screen|card(?:-loose)?|section|\[[^\]\s]+\])(?=$|[\s'"`])/gm;
const PHYSICAL_STYLE = /\b(?:marginLeft|marginRight|paddingLeft|paddingRight)\s*:/g;

describe('UI lint', () => {
  test('helpers find what they should', () => {
    const ids = findAnalyticsIds(`<Button analyticsId="home_assign" /> <Chip analyticsId={'x'} /> { analyticsId: \`row_\${i}\` }`);
    assert.deepEqual(ids.map((i) => i.id), ['home_assign', 'x', 'row_${i}']);
    assert.deepEqual('className="ms-2 ml-2 pr-[3px] hover:left-0 chevron-right"'.match(PHYSICAL_CLASS), ['ml-2', 'pr-[3px]', 'left-0']);
    assert.deepEqual("color: '#1F5D4C', bg: 'bg-[#fff]', id: '#foo'".match(HEX), ['#1F5D4C', '#fff']);
  });

  test('analyticsId literals are snake_case and ≤ 40 chars', () => {
    const problems: string[] = [];
    for (const file of featureFiles) {
      for (const { id, index } of findAnalyticsIds(file.code)) {
        // Dynamic parts of a template literal are checked as a placeholder.
        const sample = id.replace(/\$\{[^}]*\}/g, 'x');
        if (!ANALYTICS_ID.test(sample) || id.length > MAX_ID_LENGTH) {
          problems.push(`${file.path}:${lineOf(file.code, index)}  "${id}"`);
        }
      }
    }
    assert.ok(problems.length === 0, report('Invalid analyticsId (snake_case, ≤ 40 chars)', problems));
  });

  test('no hard-coded hex colors in screens and feature components', () => {
    const problems: string[] = [];
    for (const file of featureFiles) {
      for (const m of file.code.matchAll(HEX)) problems.push(`${file.path}:${lineOf(file.code, m.index ?? 0)}  ${m[0]}`);
    }
    assert.ok(problems.length === 0, report('Hex colors (use Tailwind classes or `colors` from @/constants/theme)', problems));
  });

  test('logical properties only (no left/right/ml/mr/pl/pr)', () => {
    const problems: string[] = [];
    for (const file of uiFiles) {
      for (const re of [PHYSICAL_CLASS, PHYSICAL_STYLE]) {
        for (const m of file.code.matchAll(re)) problems.push(`${file.path}:${lineOf(file.code, m.index ?? 0)}  ${m[0]}`);
      }
    }
    assert.ok(problems.length === 0, report('Physical direction classes/styles (use ms-/me-/ps-/pe-/start-/end-)', problems));
  });
});
