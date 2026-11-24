/// <reference types="node" />
// The first-launch consent screen: a Privacy Policy link that is not a choice, and no third-party
// names in its text. Source-level checks (the repo has no React Native component tests).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';

import { ROOT, stripComments } from './scan.ts';

const read = (file: string) => readFileSync(join(ROOT, file), 'utf8');
const consent = stripComments(read('src/app/consent.tsx'));
const hook = stripComments(read('src/hooks/use-open-privacy-policy.ts'));
const settings = stripComments(read('src/app/(tabs)/settings.tsx'));
const common = JSON.parse(read('src/lib/i18n/locales/en/common.json')) as { consent: Record<string, string> };

describe('consent screen', () => {
  test('has one Privacy Policy link (role link) that reuses the shared opener', () => {
    assert.match(consent, /useOpenPrivacyPolicy\(\)/);
    assert.match(consent, /analyticsId="consent_privacy_policy"/);
    assert.match(consent, /accessibilityRole="link"/);
    assert.match(consent, /accessibilityLabel=\{t\('settings:privacyPolicy'\)\}/);
    assert.ok(!/PRIVACY_POLICY_URL|https?:\/\//.test(consent), 'URL must come from the shared hook, not the screen');
  });

  test('the shared opener uses the one constant and the in-app browser, in Settings too', () => {
    assert.match(hook, /WebBrowser\.openBrowserAsync\(PRIVACY_POLICY_URL\)/);
    assert.match(settings, /useOpenPrivacyPolicy\(\)/);
    assert.ok(!/PRIVACY_POLICY_URL/.test(settings), 'Settings must not duplicate the URL');
  });

  test('the link is not a consent choice and sends no event', () => {
    assert.ok(!/\btrack\(|trackScreen\(/.test(consent + hook), 'no track() on the link path');
    const link = consent.slice(consent.indexOf('consent_privacy_policy'));
    const linkBlock = link.slice(0, link.indexOf('</Touchable>'));
    assert.ok(!/consent\.(accept|decline)|choose\(|router\./.test(linkBlock), 'link must not choose or navigate');
    // The two choices stay: decline first, allow second, same variant.
    assert.ok(consent.indexOf("consent_decline") < consent.indexOf("consent_allow"));
    assert.equal((consent.match(/variant="secondary"/g) ?? []).length, 2);
  });

  test('layout still scrolls and stacks buttons at large font scale', () => {
    assert.match(consent, /<ScrollView/);
    assert.match(consent, /PixelRatio\.getFontScale\(\) > 1\.3/);
    assert.match(consent, /min-h-\[44px\]/);
  });

  test('consent text names no third party', () => {
    for (const text of Object.values(common.consent)) assert.ok(!/posthog|crashlytics|firebase|google/i.test(text), text);
  });
});
