/// <reference types="node" />
// A sheet route starts below the top of the window, so its KeyboardAvoidingView needs that offset or
// the pinned footer ends up under the keyboard's Done bar. Source-level check (no component tests).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { ROOT, stripComments } from './scan.ts';

const sheet = stripComments(readFileSync(join(ROOT, 'src/components/ui/SheetScreen.tsx'), 'utf8'));

test('SheetScreen passes its top offset to KeyboardAvoidingView', () => {
  assert.match(sheet, /keyboardVerticalOffset=\{insets\.top\}/);
});
