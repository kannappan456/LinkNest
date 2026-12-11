import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { getAnalyticsSummary } from '../controllers/analyticsController.js';
import { redirectToOriginalUrl } from '../controllers/redirectController.js';
import { getShortUrlById } from '../controllers/shortUrlController.js';
import Click from '../models/Click.js';
import ShortUrl from '../models/ShortUrl.js';

const shortUrlId = '0123456789abcdef01234567';
const userId = 'abcdef012345678901234567';
const originalMethods = {};

function replaceMethod(model, method, replacement) {
  const modelName = model === Click ? 'Click' : 'ShortUrl';
  const key = `${modelName}.${method}`;
  if (!(key in originalMethods)) originalMethods[key] = model[method];
  model[method] = replacement;
}

function restoreMethods() {
  for (const [key, original] of Object.entries(originalMethods)) {
    const [modelName, method] = key.split('.');
    const model = modelName === 'Click' ? Click : ShortUrl;
    model[method] = original;
  }
  for (const method of Object.keys(originalMethods)) delete originalMethods[method];
}

function responseMock() {
  return {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    end() { this.ended = true; return this; },
    json(payload) { this.payload = payload; return this; },
    redirect(code, destination) { this.statusCode = code; this.destination = destination; return this; },
  };
}

async function invoke(handler, req, res = responseMock()) {
  let handlerError;
  handler(req, res, (error) => { handlerError = error; });
  await new Promise((resolve) => setImmediate(resolve));
  if (handlerError) throw handlerError;
  return res;
}

function makeRequest({ method = 'GET', query = {}, headers = {} } = {}) {
  const normalizedHeaders = Object.fromEntries(
    Object.entries({ accept: 'text/html', ...headers }).map(([key, value]) => [key.toLowerCase(), value])
  );
  return {
    method,
    params: { shortCode: 'abc123' },
    query,
    user: { _id: userId },
    get(name) { return normalizedHeaders[name.toLowerCase()] || ''; },
    accepts() { return 'json'; },
  };
}

beforeEach(() => {
  replaceMethod(ShortUrl, 'findOne', () => {
    const query = Promise.resolve({
      _id: shortUrlId,
      userId,
      originalUrl: 'https://destination.example/page',
      shortCode: 'abc123',
      isActive: true,
    });
    query.select = () => query;
    return query;
  });
  replaceMethod(ShortUrl, 'updateOne', async () => ({ acknowledged: true }));
  replaceMethod(ShortUrl, 'findOneAndUpdate', async () => ({
    _id: shortUrlId,
    userId,
    originalUrl: 'https://destination.example/page',
    shortCode: 'abc123',
    isActive: true,
    totalClicks: 1,
  }));
  replaceMethod(ShortUrl, 'findById', async () => ({
    _id: shortUrlId,
    userId,
    originalUrl: 'https://destination.example/page',
    shortCode: 'abc123',
    isActive: true,
    totalClicks: 0,
    lean() { return this; },
  }));
  replaceMethod(ShortUrl, 'find', () => ({
    select() { return this; },
    sort() { return this; },
    skip() { return this; },
    limit() { return this; },
    lean: async () => [{ _id: shortUrlId, shortCode: 'abc123', totalClicks: 5, isActive: true }],
  }));
  replaceMethod(ShortUrl, 'countDocuments', async () => 1);
  replaceMethod(Click, 'create', async () => ({}));
  replaceMethod(Click, 'deleteMany', async () => ({}));
  replaceMethod(Click, 'find', () => ({
    select() { return this; },
    sort() { return this; },
    limit() { return this; },
    populate() { return this; },
    lean: async () => [],
  }));
  replaceMethod(Click, 'aggregate', async (pipeline) => {
    if (pipeline.some((stage) => stage.$facet)) {
      return [{
        trafficSources: [{ _id: 'qr', clicks: 2 }, { _id: 'direct', clicks: 3 }],
        qrVsDirect: [{ _id: 'qr', clicks: 2 }, { _id: 'direct', clicks: 3 }],
        devices: [],
        browsers: [],
        operatingSystems: [],
        countries: [],
        cities: [],
        weekdays: [],
        hours: [],
        daily: [],
        links: [],
      }];
    }
    return [{ _id: shortUrlId, clicks: 5 }];
  });
  replaceMethod(Click, 'countDocuments', async () => 5);
});

afterEach(restoreMethods);

test('QR redirect records QR source and increments the owning short URL', async () => {
  const recordedClicks = [];
  let atomicUpdate;
  replaceMethod(Click, 'create', async (click) => { recordedClicks.push(click); });
  replaceMethod(ShortUrl, 'findOneAndUpdate', async (...args) => {
    atomicUpdate = args;
    return { _id: shortUrlId, totalClicks: 1 };
  });

  const res = await invoke(redirectToOriginalUrl, makeRequest({ query: { source: 'qr' } }));

  assert.equal(res.statusCode, 302);
  assert.equal(res.destination, 'https://destination.example/page');
  assert.equal(recordedClicks[0].source, 'qr');
  assert.deepEqual(atomicUpdate[1], { $inc: { totalClicks: 1 } });
  assert.equal(atomicUpdate[0]._id, shortUrlId);
  assert.ok(atomicUpdate[0].$and[1].$or.some((condition) => condition.$expr));
});

test('ordinary redirects are classified as direct', async () => {
  let recordedClick;
  replaceMethod(Click, 'create', async (click) => { recordedClick = click; });

  await invoke(redirectToOriginalUrl, makeRequest());

  assert.equal(recordedClick.source, 'direct');
});

test('HEAD and prefetch requests do not create click records', async () => {
  let clickCount = 0;
  replaceMethod(Click, 'create', async () => { clickCount += 1; });

  const head = await invoke(redirectToOriginalUrl, makeRequest({ method: 'HEAD', query: { source: 'qr' } }));
  const prefetch = await invoke(redirectToOriginalUrl, makeRequest({
    query: { source: 'qr' },
    headers: { purpose: 'prefetch' },
  }));

  assert.equal(head.statusCode, 204);
  assert.equal(prefetch.statusCode, 204);
  assert.equal(clickCount, 0);
});

test('link-preview bots may follow a redirect without incrementing clicks', async () => {
  let clickCount = 0;
  replaceMethod(Click, 'create', async () => { clickCount += 1; });

  const res = await invoke(redirectToOriginalUrl, makeRequest({
    query: { source: 'qr' },
    headers: { 'user-agent': 'WhatsApp' },
  }));

  assert.equal(res.statusCode, 302);
  assert.equal(clickCount, 0);
});

test('short URL detail lookup is scoped to the authenticated owner', async () => {
  let lookup;
  replaceMethod(ShortUrl, 'findOne', (query) => {
    lookup = query;
    return {
      select() { return this; },
      lean: async () => null,
    };
  });

  await assert.rejects(invoke(getShortUrlById, {
    ...makeRequest(),
    params: { id: shortUrlId },
  }), (error) => error.statusCode === 404);

  assert.deepEqual(lookup, { _id: shortUrlId, userId });
});

test('analytics reports QR scans, direct clicks, and QR percentage', async () => {
  const res = await invoke(getAnalyticsSummary, makeRequest());

  assert.equal(res.payload.summary.totalClicks, 5);
  assert.equal(res.payload.summary.qrClicks, 2);
  assert.equal(res.payload.summary.directClicks, 3);
  assert.equal(res.payload.summary.qrClickPercentage, 40);
});