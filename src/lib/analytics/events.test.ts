/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { EVENT_NAMES } from './events.ts';

test('every event name follows Firebase naming rules', () => {
  for (const name of Object.keys(EVENT_NAMES)) {
    assert.match(name, /^[a-z][a-z0-9_]{0,39}$/, name);
    assert.ok(!/^(firebase_|google_|ga_)/.test(name), name);
  }
});
