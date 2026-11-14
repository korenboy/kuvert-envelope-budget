/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { compareAppVersions, FIRST_PAID_VERSION, installMarkerFor, isValidAppVersion } from './install-marker.ts';

test('first launch of the free release: founder with the install version', () => {
  assert.deepEqual(installMarkerFor({ installVersion: null }, '1.0.0'), { founder: true, installVersion: '1.0.0' });
  assert.deepEqual(installMarkerFor({ installVersion: null }, '1.0.3'), { founder: true, installVersion: '1.0.3' });
});

test('already marked: never overwritten (an update keeps the original install)', () => {
  assert.equal(installMarkerFor({ installVersion: '1.0.0' }, '1.0.1'), null);
  assert.equal(installMarkerFor({ installVersion: '1.0.0' }, '1.1.0'), null);
});

test('installs from the first paid version on are not founders', () => {
  assert.deepEqual(installMarkerFor({ installVersion: null }, FIRST_PAID_VERSION), { founder: false, installVersion: FIRST_PAID_VERSION });
  assert.deepEqual(installMarkerFor({ installVersion: null }, '2.0'), { founder: false, installVersion: '2.0' });
});

test('an invalid running version writes nothing', () => {
  for (const v of ['', '?', '1.0.0-beta', 'v1.0.0', '1.0.0.0', ' 1.0.0']) {
    assert.equal(installMarkerFor({ installVersion: null }, v), null, v);
  }
});

test('version format and numeric comparison', () => {
  assert.ok(isValidAppVersion('1'));
  assert.ok(isValidAppVersion('1.0'));
  assert.ok(isValidAppVersion('10.20.30'));
  assert.ok(!isValidAppVersion(null));
  assert.ok(!isValidAppVersion(1));
  assert.ok(!isValidAppVersion('1..0'));
  assert.equal(compareAppVersions('1.0', '1.0.0'), 0);
  assert.ok(compareAppVersions('1.0.9', '1.1.0') < 0);
  assert.ok(compareAppVersions('1.10.0', '1.9.0') > 0);
  assert.ok(compareAppVersions('2', '1.99.99') > 0);
});
