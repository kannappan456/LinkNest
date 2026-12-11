import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildAnalyticsMatch,
  parseAnalyticsDateRange,
  parseAnalyticsPagination,
} from '../utils/analyticsQuery.js';

const fixedNow = new Date('2026-12-11T15:30:00.000Z');

test('preset ranges use inclusive UTC calendar days and previous-period bounds', () => {
  const today = parseAnalyticsDateRange({ range: 'today' }, fixedNow);
  assert.equal(today.start.toISOString(), '2026-12-11T00:00:00.000Z');
  assert.equal(today.endExclusive.toISOString(), '2026-12-12T00:00:00.000Z');
  assert.equal(today.previous.start.toISOString(), '2026-12-10T00:00:00.000Z');
  assert.equal(today.days, 1);

  const lastSeven = parseAnalyticsDateRange({ range: '7d' }, fixedNow);
  assert.equal(lastSeven.start.toISOString(), '2026-12-05T00:00:00.000Z');
  assert.equal(lastSeven.days, 7);
});

test('custom dates validate format, actual calendar days, ordering, and future dates', () => {
  const custom = parseAnalyticsDateRange({ range: 'custom', startDate: '2026-12-01', endDate: '2026-12-11' }, fixedNow);
  assert.equal(custom.days, 11);
  assert.equal(custom.endExclusive.toISOString(), '2026-12-12T00:00:00.000Z');
  assert.throws(() => parseAnalyticsDateRange({ range: 'custom', startDate: '2026-02-30', endDate: '2026-03-01' }, fixedNow), (error) => error.statusCode === 400);
  assert.throws(() => parseAnalyticsDateRange({ range: 'custom', startDate: '2026-12-05', endDate: '2026-12-04' }, fixedNow), (error) => error.statusCode === 400);
  assert.throws(() => parseAnalyticsDateRange({ range: 'custom', startDate: '2026-12-01', endDate: '2026-12-12' }, fixedNow), (error) => error.statusCode === 400);
});

test('all-time range has no date bounds and match always scopes user/link', () => {
  const range = parseAnalyticsDateRange({ range: 'all' }, fixedNow);
  assert.equal(range.start, null);
  assert.deepEqual(buildAnalyticsMatch('user-1', range, 'link-1'), { userId: 'user-1', shortUrlId: 'link-1' });
});

test('analytics pagination is bounded and rejects invalid values', () => {
  assert.deepEqual(parseAnalyticsPagination({ page: '3', limit: '50' }), { page: 3, limit: 50, skip: 100 });
  assert.throws(() => parseAnalyticsPagination({ page: 0 }), (error) => error.statusCode === 400);
  assert.throws(() => parseAnalyticsPagination({ limit: 101 }), (error) => error.statusCode === 400);
});
