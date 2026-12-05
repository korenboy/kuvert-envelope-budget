/// <reference types="node" />
// Native SDKs stay behind their modules (CLAUDE.md): screens and hooks use @/lib/analytics and
// the repositories, never the SDKs directly.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { lineOf, sourceFiles } from './scan.ts';

const RULES = [
  { pkg: '@react-native-firebase', allowed: 'src/lib/analytics/' },
  { pkg: 'posthog-react-native', allowed: 'src/lib/analytics/' },
  { pkg: 'expo-sqlite', allowed: 'src/lib/data/sqlite/' },
] as const;

/** Module specifiers of import/export-from, dynamic import() and require(). */
export function importedModules(code: string): { spec: string; index: number }[] {
  const re = /(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)(['"])([^'"\n]+)\1/g;
  return [...code.matchAll(re)].map((m) => ({ spec: m[2], index: m.index ?? 0 }));
}

const files = sourceFiles('src');

describe('SDK boundaries', () => {
  test('import parser', () => {
    const code = "import a from '@react-native-firebase/app';\nimport 'expo-sqlite';\nconst p = require('@react-native-firebase/crashlytics');\nconst x = await import('expo-sqlite/kv-store');\nexport { y } from './y';";
    assert.deepEqual(
      importedModules(code).map((m) => m.spec),
      ['@react-native-firebase/app', 'expo-sqlite', '@react-native-firebase/crashlytics', 'expo-sqlite/kv-store', './y'],
    );
  });

  for (const rule of RULES) {
    test(`${rule.pkg} is only imported in ${rule.allowed}`, () => {
      const problems: string[] = [];
      for (const file of files) {
        if (file.path.startsWith(rule.allowed)) continue;
        for (const { spec, index } of importedModules(file.code)) {
          if (spec === rule.pkg || spec.startsWith(`${rule.pkg}/`)) {
            problems.push(`${file.path}:${lineOf(file.code, index)}  ${spec}`);
          }
        }
      }
      assert.ok(problems.length === 0, `${rule.pkg} outside ${rule.allowed}:\n  ${problems.join('\n  ')}`);
    });
  }
});
