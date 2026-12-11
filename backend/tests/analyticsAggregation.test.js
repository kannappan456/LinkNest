import assert from 'node:assert/strict';
import { test } from 'node:test';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { getAnalyticsSummary, getLinkAnalytics } from '../controllers/analyticsController.js';
import Click from '../models/Click.js';
import ShortUrl from '../models/ShortUrl.js';

dotenv.config({ path: new URL('../.env', import.meta.url) });

function temporaryDatabaseUri(originalUri, databaseName) {
  const uri = new URL(originalUri);
  const originalDatabase = uri.pathname.replace(/^\//, '') || 'admin';
  uri.pathname = `/${databaseName}`;
  if (uri.username && !uri.searchParams.has('authSource')) uri.searchParams.set('authSource', originalDatabase);
  return uri.toString();
}

function invoke(handler, req) {
  return new Promise((resolve, reject) => {
    const response = { status() { return this; }, json: resolve };
    handler(req, response, reject);
  });
}

function request(userId, query = {}, params = {}) {
  return { user: { _id: userId }, query, params };
}

test('MongoDB analytics aggregates actual user clicks, filters UTC dates and protects per-link details', async (t) => {
  const sourceUri = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!sourceUri) {
    t.skip('MONGODB_URI or MONGO_URI is not configured.');
    return;
  }

  const databaseName = `linknest_analytics_test_${Date.now()}`;
  try {
    await mongoose.connect(temporaryDatabaseUri(sourceUri, databaseName), { serverSelectionTimeoutMS: 2500 });
  } catch {
    await mongoose.disconnect().catch(() => {});
    t.skip('MongoDB is not available for analytics aggregation integration testing.');
    return;
  }

  const ownerId = new mongoose.Types.ObjectId();
  const otherUserId = new mongoose.Types.ObjectId();
  try {
    const firstLink = await ShortUrl.create({ userId: ownerId, originalUrl: 'https://docs.example/one', shortCode: 'analytics-one', title: 'Docs One', totalClicks: 999 });
    const secondLink = await ShortUrl.create({ userId: ownerId, originalUrl: 'https://docs.example/two', shortCode: 'analytics-two', title: 'Docs Two' });
    const now = new Date();
    const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 10));
    const yesterday = new Date(today.getTime() - 86400000);
    await Click.create([
      { shortUrlId: firstLink._id, userId: ownerId, clickedAt: today, source: 'qr', trafficSource: 'qr', device: 'mobile', browser: 'Mobile Safari', operatingSystem: 'iOS', country: 'Unknown', city: 'Unknown' },
      { shortUrlId: firstLink._id, userId: ownerId, clickedAt: today, source: 'direct', trafficSource: 'search', device: 'desktop', browser: 'Chrome', operatingSystem: 'Windows', country: 'Unknown', city: 'Unknown' },
      { shortUrlId: firstLink._id, userId: ownerId, clickedAt: yesterday, source: 'direct', referrer: 'External legacy' },
      { shortUrlId: secondLink._id, userId: ownerId, clickedAt: yesterday, source: 'direct', referrer: 'Direct' },
      { shortUrlId: firstLink._id, userId: otherUserId, clickedAt: today, source: 'direct', trafficSource: 'direct', device: 'desktop' },
    ]);
    await Click.collection.updateOne(
      { shortUrlId: firstLink._id, userId: ownerId, clickedAt: yesterday },
      { $unset: { source: '', device: '', browser: '', operatingSystem: '', country: '', city: '', trafficSource: '' } }
    );
    await Click.collection.updateOne(
      { shortUrlId: secondLink._id, userId: ownerId, clickedAt: yesterday },
      { $unset: { device: '', browser: '', operatingSystem: '', country: '', city: '', trafficSource: '' } }
    );

    const summary = await invoke(getAnalyticsSummary, request(ownerId, { range: 'today', page: '1', limit: '20' }));
    assert.equal(summary.summary.totalClicks, 4);
    assert.equal(summary.summary.clicksInRange, 2);
    assert.equal(summary.summary.clicksToday, 2);
    assert.equal(summary.summary.qrClicks, 1);
    assert.equal(summary.summary.directClicks, 1);
    assert.equal(summary.summary.unknownClicks, 0);
    assert.equal(summary.summary.uniqueVisitorsAvailable, false);
    assert.equal(summary.geographyAvailable, false);
    assert.ok(summary.deviceBreakdown.some((item) => item.label === 'mobile' && item.clicks === 1));
    assert.ok(summary.deviceBreakdown.some((item) => item.label === 'desktop' && item.clicks === 1));
    assert.ok(summary.countryBreakdown.every((item) => item.label === 'Unknown'));
    const firstLinkSummary = summary.linkPerformance.find((item) => item._id.toString() === firstLink._id.toString());
    assert.equal(firstLinkSummary.clicksInRange, 2);
    assert.equal(firstLinkSummary.allTimeClicks, 3);
    assert.equal(firstLinkSummary.totalClicks, 3);
    assert.equal(summary.qrDirectClicksPerDay[0].qrClicks, 1);
    assert.equal(summary.qrDirectClicksPerDay[0].directClicks, 1);

    const linkAnalytics = await invoke(getLinkAnalytics, request(ownerId, { range: 'all', page: '1', limit: '1' }, { id: firstLink._id.toString() }));
    assert.equal(linkAnalytics.link.clicksInRange, 3);
    assert.equal(linkAnalytics.link.totalClicks, 3);
    assert.equal(linkAnalytics.summary.unknownClicks, 1);
    assert.equal(linkAnalytics.summary.directClicks, 1);
    assert.equal(linkAnalytics.pagination.totalItems, 3);
    assert.equal(linkAnalytics.clicks.length, 1);
    assert.equal('ip' in linkAnalytics.clicks[0], false);
    await assert.rejects(invoke(getLinkAnalytics, request(otherUserId, { range: 'all' }, { id: firstLink._id.toString() })), (error) => error.statusCode === 404);
    await assert.rejects(invoke(getAnalyticsSummary, request(ownerId, { range: 'custom', startDate: '2026-02-31', endDate: '2026-03-01' })), (error) => error.statusCode === 400);
  } finally {
    await mongoose.connection.dropDatabase().catch(() => {});
    await mongoose.disconnect();
  }
});
