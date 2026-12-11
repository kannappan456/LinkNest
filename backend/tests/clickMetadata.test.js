import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeClickMetadata } from '../utils/clickMetadata.js';

test('normalizes mobile, tablet, desktop, browser, and operating system from User-Agent', () => {
  const mobile = normalizeClickMetadata({
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1',
    source: 'direct',
  });
  assert.deepEqual({ device: mobile.device, browser: mobile.browser, operatingSystem: mobile.operatingSystem }, {
    device: 'mobile', browser: 'Mobile Safari', operatingSystem: 'iOS',
  });

  const desktop = normalizeClickMetadata({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36',
  });
  assert.equal(desktop.device, 'desktop');
  assert.equal(desktop.browser, 'Chrome');
  assert.equal(desktop.operatingSystem, 'Windows');

  const unknown = normalizeClickMetadata();
  assert.equal(unknown.device, 'unknown');
  assert.equal(unknown.browser, 'Unknown');
  assert.equal(unknown.operatingSystem, 'Unknown');
  assert.equal(unknown.country, 'Unknown');
  assert.equal(unknown.city, 'Unknown');
});

test('categorizes QR, direct, search, social, external and malformed referrers', () => {
  assert.equal(normalizeClickMetadata({ source: 'qr', referrer: 'https://google.com' }).trafficSource, 'qr');
  assert.equal(normalizeClickMetadata({ referrer: 'Direct' }).trafficSource, 'direct');
  assert.equal(normalizeClickMetadata({ referrer: 'https://www.google.com/search?q=linknest' }).trafficSource, 'search');
  assert.equal(normalizeClickMetadata({ referrer: 'https://m.facebook.com/' }).trafficSource, 'social');
  assert.equal(normalizeClickMetadata({ referrer: 'https://docs.example.org/page' }).trafficSource, 'external');
  assert.equal(normalizeClickMetadata({ referrer: 'not a URL' }).trafficSource, 'unknown');
});
