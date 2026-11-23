/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { compareAppVersions, FIRST_PAID_VERSION, installMarkerFor, isFounder, isValidAppVersion } from './install-marker.ts';

const FRESH = { installVersion: null, founder: false };
const TODAY = '2026-11-23';

test('first launch of the free release: founder with the install version', () => {
  assert.deepEqual(installMarkerFor(FRESH, '1.0.0', TODAY), { founder: true, installVersion: '1.0.0', installDate: TODAY });
  assert.deepEqual(installMarkerFor(FRESH, '1.0.3', TODAY), { founder: true, installVersion: '1.0.3', installDate: TODAY });
});

test('already marked: never overwritten (an update keeps the original install)', () => {
  assert.equal(installMarkerFor({ installVersion: '1.0.0', founder: true }, '1.0.1', TODAY), null);
  assert.equal(installMarkerFor({ installVersion: '1.0.0', founder: true }, '1.1.0', TODAY), null);
  assert.equal(installMarkerFor({ installVersion: '1.1.0', founder: false }, '1.2.0', TODAY), null);
});

test('a founder whose install_version was lost or corrupt stays a founder', () => {
  assert.equal(installMarkerFor({ installVersion: null, founder: true }, '1.1.0', TODAY), null);
});

test('installs from the first paid version on are not founders', () => {
  assert.deepEqual(installMarkerFor(FRESH, FIRST_PAID_VERSION, TODAY), { founder: false, installVersion: FIRST_PAID_VERSION, installDate: TODAY });
  assert.deepEqual(installMarkerFor(FRESH, '2.0', TODAY), { founder: false, installVersion: '2.0', installDate: TODAY });
});

test('an invalid running version writes nothing', () => {
  for (const v of ['', '?', '1.0.0-beta', 'v1.0.0', '1.0.0.0', ' 1.0.0']) {
    assert.equal(installMarkerFor(FRESH, v, TODAY), null, v);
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

test('isFounder: first installed before 1.1.0 (numeric semver compare)', () => {
  for (const v of ['1.0.0', '1.0.1', '1.0', '1', '0.9.9', '1.0.10', '1.0.99']) assert.equal(isFounder(v), true, v);
  for (const v of ['1.1.0', '1.1', '1.1.1', '1.10.0', '2.0.0', '10.0']) assert.equal(isFounder(v), false, v);
});

test('isFounder: missing or malformed versions are not founders', () => {
  for (const v of [null, undefined, '', 'unknown', '1.0.0-beta', 'v1.0.0', '1.0.0.0', ' 1.0.0']) {
    assert.equal(isFounder(v), false, String(v));
  }
});
