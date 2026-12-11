import assert from 'node:assert/strict';
import test from 'node:test';
import { buildAnalyticsCsv, createAnalyticsPdf } from '../src/utils/exportAnalytics.js';

const report = {
  range: { key: '7d', label: 'Last 7 days (UTC)' },
  summary: {
    totalClicks: 9,
    clicksInRange: 4,
    clicksToday: 1,
    activeShortUrls: 2,
    averageDailyClicks: 0.57,
    qrClicks: 3,
    directClicks: 1,
  },
  clicksPerDay: [{ date: '2026-12-10', clicks: 4 }],
  deviceBreakdown: [{ label: 'mobile', clicks: 3 }, { label: 'Unknown', clicks: 1 }],
  browserBreakdown: [{ label: 'Safari', clicks: 3 }],
  operatingSystemBreakdown: [{ label: 'iOS', clicks: 3 }],
  trafficSourceBreakdown: [{ label: 'qr', clicks: 3 }, { label: 'direct', clicks: 1 }],
  cityBreakdown: [{ country: 'Unknown', city: 'Unknown', clicks: 4 }],
  countryBreakdown: [{ label: 'Unknown', clicks: 4 }],
  linkPerformance: [{ title: 'Docs, guide', shortCode: 'docs', shortLink: 'https://short.example/docs', originalUrl: 'https://docs.example/page', clicksInRange: 4, allTimeClicks: 9, lastClickAt: '2026-12-10T12:00:00.000Z' }],
};

test('CSV contains selected-range metrics and escapes data values', () => {
  const csv = buildAnalyticsCsv(report);
  assert.match(csv, /Last 7 days \(UTC\)/);
  assert.match(csv, /Clicks in selected range,4/);
  assert.match(csv, /2026-12-10,4/);
  assert.match(csv, /"Docs, guide"/);
  assert.match(csv, /Unique visitors,Not measured/);
  assert.match(csv, /Unknown,Unknown,4/);
});

test('PDF report builds from actual report rows and has non-empty bytes', async () => {
  const pdf = await createAnalyticsPdf(report);
  const bytes = pdf.output('arraybuffer');
  assert.ok(bytes.byteLength > 1000);
  assert.equal(pdf.internal.getNumberOfPages() >= 1, true);
});
