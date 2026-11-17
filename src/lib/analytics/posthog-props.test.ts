/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { EVENT_PARAMS } from './event-params.ts';
import { FORBIDDEN_PROPERTY_NAMES, SCREEN_EVENT_NAME, appSuperProperties, toPosthogProperties } from './posthog-props.ts';

test('only params declared for the event are sent', () => {
  const props = toPosthogProperties('onboarding_step_view', { step: 'currency', step_index: 2, amount: 500, payee: 'Lidl' });
  assert.deepEqual(props, { step: 'currency', step_index: 2 });
});

test('unknown events and missing params send nothing', () => {
  assert.equal(toPosthogProperties('not_an_event', { a: 1 }), undefined);
  assert.equal(toPosthogProperties('onboarding_start', undefined), undefined);
});

test('no declared event param can carry personal or financial data', () => {
  const forbidden = new Set<string>(FORBIDDEN_PROPERTY_NAMES);
  for (const [event, names] of Object.entries(EVENT_PARAMS)) {
    for (const name of names as readonly string[]) {
      assert.ok(!forbidden.has(name), `${event} declares forbidden param "${name}"`);
    }
  }
});

test('screen event name is screen_viewed', () => {
  assert.equal(SCREEN_EVENT_NAME, 'screen_viewed');
});

test('super properties always carry app and environment', () => {
  assert.deepEqual(appSuperProperties(true), { app: 'kuvert', environment: 'dev' });
  assert.deepEqual(appSuperProperties(false), { app: 'kuvert', environment: 'prod' });
});
