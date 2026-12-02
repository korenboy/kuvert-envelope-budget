/// <reference types="node" />
// The privacy/support site (site/) must be self-contained (no external requests, no scripts, no
// trackers), link the pages the App Store needs, and use the same support address as the app.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';

import { SUPPORT_EMAIL } from '../constants/app.ts';
import { ROOT } from './scan.ts';

const PAGES = ['index.html', 'privacy.html', 'support.html'] as const;
const read = (page: string) => readFileSync(join(ROOT, 'site', page), 'utf8');

describe('site/', () => {
  for (const page of PAGES) {
    test(`${page} is self-contained`, () => {
      const html = read(page);
      assert.ok(html.startsWith('<!DOCTYPE html>'));
      assert.match(html, /<meta name="viewport"/);
      assert.ok(!/<script\b/i.test(html), 'no scripts');
      assert.ok(!/<iframe\b/i.test(html), 'no iframes');
      // Resources (not navigation links) must be same-origin.
      assert.ok(!/\b(?:src|srcset)\s*=\s*["'](?:https?:)?\/\//i.test(html), 'no external src');
      assert.ok(!/<link\b[^>]*href\s*=\s*["'](?:https?:)?\/\//i.test(html), 'no external stylesheet/icon');
      assert.ok(!/@import|url\(\s*["']?(?:https?:)?\/\//i.test(html), 'no external CSS resources');
      for (const m of html.matchAll(/\b(?:src|href)="([^"#:]+)"/g)) {
        assert.ok(existsSync(join(ROOT, 'site', m[1])), `${page} references missing ${m[1]}`);
      }
    });

    test(`${page} uses SUPPORT_EMAIL from src/constants/app.ts`, () => {
      const emails = [...read(page).matchAll(/[\w.+-]+@[\w-]+\.[\w.-]+/g)].map((m) => m[0]);
      assert.ok(emails.length > 0, 'shows a contact address');
      for (const email of emails) assert.equal(email, SUPPORT_EMAIL);
    });
  }

  test('privacy policy covers what SPEC §9 requires', () => {
    const html = read('privacy.html');
    for (const phrase of [
      'Effective date: December 2, 2026',
      'stored only on your iPhone',
      'PostHog',
      'Crashlytics',
      'no in-app purchases',
      'Share anonymous usage data',
      'No selling',
      'IDFA',
      'Children',
    ]) {
      assert.ok(html.includes(phrase), phrase);
    }
  });

  test('privacy policy: 1.0.0 facts kept, no post-update send window', () => {
    for (const page of ['privacy.html', 'support.html'] as const) {
      const html = read(page);
      assert.ok(!/first moments/i.test(html), `${page}: no update-window text`);
      assert.ok(!/short update window/i.test(html), `${page}: no update-window text`);
    }
    const html = read('privacy.html');
    assert.ok(html.includes('Updating from version 1.0.0'));
    assert.ok(html.includes('Version 1.0.0 shares anonymous usage data and crash reports'));
    assert.ok(html.includes('by default'));
    assert.ok(html.includes('nothing is sent until you tap "Allow"'));
  });

  test('one firebase.json at the root: Hosting serves site/, RNFB config alongside', () => {
    const config = JSON.parse(readFileSync(join(ROOT, 'firebase.json'), 'utf8')) as {
      hosting: { public: string };
      'react-native': Record<string, unknown>;
    };
    assert.equal(config.hosting.public, 'site');
    // Off at every launch; JS enables Crashlytics only after analytics consent (1.0.1).
    assert.equal(config['react-native'].crashlytics_auto_collection_enabled, false);
    // RNFB's iOS build script uses the FIRST firebase.json within two levels of the project root.
    // A second one (e.g. site/firebase.json) silently drops the whole react-native config:
    // Crashlytics off, ad/consent defaults on.
    assert.ok(!existsSync(join(ROOT, 'site', 'firebase.json')), 'site/firebase.json must not exist');
  });
});
