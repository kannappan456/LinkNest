import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import bcrypt from 'bcryptjs';
import { createShortUrl, updateShortUrl } from '../controllers/shortUrlController.js';
import { redirectToOriginalUrl, verifyShortUrlPassword } from '../controllers/redirectController.js';
import { getAnalyticsSummary } from '../controllers/analyticsController.js';
import Click from '../models/Click.js';
import ShortUrl from '../models/ShortUrl.js';

const shortUrlId = '0123456789abcdef01234567';
const userId = 'abcdef012345678901234567';
const originals = {};

function replaceMethod(model, method, replacement) {
  const modelName = model === Click ? 'Click' : 'ShortUrl';
  const key = `${modelName}.${method}`;
  if (!(key in originals)) originals[key] = model[method];
  model[method] = replacement;
}

function restoreMethods() {
  for (const [key, original] of Object.entries(originals)) {
    const [modelName, method] = key.split('.');
    (modelName === 'Click' ? Click : ShortUrl)[method] = original;
    delete originals[key];
  }
}

function queryPromise(value) {
  const query = Promise.resolve(value);
  query.select = () => query;
  return query;
}

function makeShortUrl(overrides = {}) {
  return {
    _id: shortUrlId,
    userId,
    shortCode: 'limited-link',
    originalUrl: 'https://destination.example/private-path',
    title: 'Private destination',
    totalClicks: 0,
    isActive: true,
    expiresAt: null,
    maxClicks: null,
    ...overrides,
  };
}

function responseMock(onComplete) {
  return {
    statusCode: 200,
    headers: {},
    status(code) { this.statusCode = code; return this; },
    set(name, value) {
      if (typeof name === 'object') Object.assign(this.headers, name);
      else this.headers[name] = value;
      return this;
    },
    type(value) { this.contentType = value; return this; },
    send(body) { this.body = body; onComplete(this); return this; },
    json(body) { this.body = body; onComplete(this); return this; },
    end() { this.ended = true; onComplete(this); return this; },
    redirect(code, destination) { this.statusCode = code; this.destination = destination; onComplete(this); return this; },
  };
}

function makeRequest({ method = 'GET', body = {}, query = {}, ip = '192.0.2.10', params = {} } = {}) {
  const headers = { accept: 'text/html' };
  return {
    method,
    body,
    query,
    params: { shortCode: 'limited-link', id: shortUrlId, ...params },
    user: { _id: userId },
    ip,
    socket: { remoteAddress: ip },
    get(name) { return headers[name.toLowerCase()] || ''; },
    accepts() { return 'json'; },
  };
}

async function invoke(handler, req) {
  return new Promise((resolve, reject) => {
    const res = responseMock(resolve);
    handler(req, res, (error) => reject(error));
  });
}

beforeEach(() => {
  replaceMethod(ShortUrl, 'findOne', () => queryPromise(makeShortUrl()));
  replaceMethod(ShortUrl, 'findOneAndUpdate', async () => ({ ...makeShortUrl(), totalClicks: 1 }));
  replaceMethod(ShortUrl, 'findById', () => ({ lean: async () => makeShortUrl() }));
  replaceMethod(ShortUrl, 'updateOne', async () => ({ acknowledged: true }));
  replaceMethod(ShortUrl, 'create', async (value) => ({
    ...value,
    _id: shortUrlId,
    toObject() { return { ...value, _id: shortUrlId }; },
  }));
  replaceMethod(ShortUrl, 'find', () => ({ select() { return this; }, sort() { return this; }, lean: async () => [] }));
  replaceMethod(Click, 'create', async () => ({}));
});

afterEach(restoreMethods);

test('creates a short URL without restrictions and returns no password hash', async () => {
  let created;
  replaceMethod(ShortUrl, 'findOne', () => Promise.resolve(null));
  replaceMethod(ShortUrl, 'create', async (value) => {
    created = value;
    return { ...value, _id: shortUrlId, toObject() { return { ...value, _id: shortUrlId }; } };
  });

  const res = await invoke(createShortUrl, makeRequest({
    method: 'POST',
    body: { originalUrl: 'https://example.com/a', customAlias: 'phase-nine' },
  }));

  assert.equal(res.body.shortUrl.passwordProtected, false);
  assert.equal('passwordHash' in res.body.shortUrl, false);
  assert.equal(created.expiresAt, undefined);
  assert.equal(created.maxClicks, undefined);
});

test('creates future expiration, click limit, and bcrypt-only password protection', async () => {
  let created;
  replaceMethod(ShortUrl, 'findOne', () => Promise.resolve(null));
  replaceMethod(ShortUrl, 'create', async (value) => {
    created = value;
    return { ...value, _id: shortUrlId, toObject() { return { ...value, _id: shortUrlId }; } };
  });
  const password = 'correct horse battery';

  const res = await invoke(createShortUrl, makeRequest({
    method: 'POST',
    body: {
      originalUrl: 'https://example.com/a',
      customAlias: 'phase-nine',
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      maxClicks: 10,
      passwordProtected: true,
      password,
    },
  }));

  assert.ok(created.expiresAt instanceof Date);
  assert.equal(created.maxClicks, 10);
  assert.notEqual(created.passwordHash, password);
  assert.equal(await bcrypt.compare(password, created.passwordHash), true);
  assert.equal(res.body.shortUrl.passwordProtected, true);
  assert.equal('passwordHash' in res.body.shortUrl, false);
});

test('rejects invalid and past expiration dates and invalid click limits', async () => {
  const invalidCases = [
    { expiresAt: '2026-02-31T12:00:00Z' },
    { expiresAt: new Date(Date.now() - 60_000).toISOString() },
    { maxClicks: 0 },
    { maxClicks: -1 },
    { maxClicks: 1.5 },
  ];
  for (const fields of invalidCases) {
    await assert.rejects(invoke(createShortUrl, makeRequest({
      method: 'POST',
      body: { originalUrl: 'https://example.com/a', ...fields },
    })), (error) => error.statusCode === 400);
  }
});

test('updates and removes restrictions while enforcing current click totals', async () => {
  const passwordHash = await bcrypt.hash('existing password', 4);
  const current = makeShortUrl({ totalClicks: 7, maxClicks: 10, passwordHash });
  current.save = async () => {};
  current.toObject = () => ({ ...current });
  replaceMethod(ShortUrl, 'findOne', () => queryPromise(current));

  const futureExpiration = new Date(Date.now() + 120_000).toISOString();
  await invoke(updateShortUrl, makeRequest({
    method: 'PUT',
    body: { expiresAt: futureExpiration, maxClicks: 12 },
  }));
  assert.equal(current.expiresAt.toISOString(), futureExpiration);
  assert.equal(current.maxClicks, 12);

  const res = await invoke(updateShortUrl, makeRequest({
    method: 'PUT',
    body: { expiresAt: null, maxClicks: null, passwordProtected: false },
  }));

  assert.equal(current.expiresAt, null);
  assert.equal(current.maxClicks, null);
  assert.equal(current.passwordHash, undefined);
  assert.equal(res.body.shortUrl.passwordProtected, false);
  await assert.rejects(invoke(updateShortUrl, makeRequest({
    method: 'PUT',
    body: { maxClicks: 6 },
  })), (error) => error.statusCode === 400);
});

test('pause and resume update the existing isActive field', async () => {
  const current = makeShortUrl({ isActive: true });
  current.save = async () => {};
  current.toObject = () => ({ ...current });
  replaceMethod(ShortUrl, 'findOne', () => queryPromise(current));

  await invoke(updateShortUrl, makeRequest({ method: 'PUT', body: { isActive: false } }));
  assert.equal(current.isActive, false);
  await invoke(updateShortUrl, makeRequest({ method: 'PUT', body: { isActive: true } }));
  assert.equal(current.isActive, true);
});

test('updates password hashes without returning them and requires the owner filter', async () => {
  const oldPasswordHash = await bcrypt.hash('old password phrase', 4);
  const current = makeShortUrl({ passwordHash: oldPasswordHash });
  current.save = async () => {};
  current.toObject = () => ({ ...current });
  let ownerQuery;
  replaceMethod(ShortUrl, 'findOne', (query) => {
    ownerQuery = query;
    return queryPromise(current);
  });

  const res = await invoke(updateShortUrl, makeRequest({
    method: 'PUT',
    body: { passwordProtected: true, password: 'new password phrase' },
  }));

  assert.deepEqual(ownerQuery, { _id: shortUrlId, userId });
  assert.notEqual(current.passwordHash, oldPasswordHash);
  assert.equal(await bcrypt.compare('new password phrase', current.passwordHash), true);
  assert.equal(res.body.shortUrl.passwordProtected, true);
  assert.equal('passwordHash' in res.body.shortUrl, false);
});

test('expired, paused, and click-limited redirects return 410 without clicks', async () => {
  let clickWrites = 0;
  let atomicWrites = 0;
  replaceMethod(Click, 'create', async () => { clickWrites += 1; });
  replaceMethod(ShortUrl, 'findOneAndUpdate', async () => { atomicWrites += 1; return null; });

  const cases = [
    makeShortUrl({ expiresAt: new Date(Date.now() - 1000) }),
    makeShortUrl({ isActive: false }),
    makeShortUrl({ maxClicks: 3, totalClicks: 3 }),
  ];
  for (const shortUrl of cases) {
    replaceMethod(ShortUrl, 'findOne', () => queryPromise(shortUrl));
    const res = await invoke(redirectToOriginalUrl, makeRequest());
    assert.equal(res.statusCode, 410);
  }
  assert.equal(clickWrites, 0);
  assert.equal(atomicWrites, 0);
});

test('password page hides the destination and does not record a click', async () => {
  const passwordHash = await bcrypt.hash('correct horse battery', 4);
  let clickWrites = 0;
  replaceMethod(ShortUrl, 'findOne', () => queryPromise(makeShortUrl({ passwordHash })));
  replaceMethod(Click, 'create', async () => { clickWrites += 1; });

  const res = await invoke(redirectToOriginalUrl, makeRequest({ query: { source: 'qr' } }));

  assert.equal(res.statusCode, 200);
  assert.match(res.body, /Password protected/);
  assert.match(res.body, /name="source" value="qr"/);
  assert.doesNotMatch(res.body, /destination\.example/);
  assert.equal(clickWrites, 0);
});

test('wrong password does not redirect or count; valid password preserves QR source', async () => {
  const passwordHash = await bcrypt.hash('correct horse battery', 4);
  let clickWrites = 0;
  let redirectIncrements = 0;
  replaceMethod(ShortUrl, 'findOne', () => queryPromise(makeShortUrl({ passwordHash })));
  replaceMethod(ShortUrl, 'findOneAndUpdate', async () => {
    redirectIncrements += 1;
    return { ...makeShortUrl(), totalClicks: 1 };
  });
  replaceMethod(Click, 'create', async (click) => { clickWrites += 1; assert.equal(click.source, 'qr'); });

  const wrong = await invoke(verifyShortUrlPassword, makeRequest({
    method: 'POST', ip: '192.0.2.31', body: { password: 'wrong-password', source: 'qr' },
  }));
  assert.equal(wrong.statusCode, 401);
  assert.doesNotMatch(wrong.body, /destination\.example/);
  assert.equal(clickWrites, 0);

  const correct = await invoke(verifyShortUrlPassword, makeRequest({
    method: 'POST', ip: '192.0.2.32', body: { password: 'correct horse battery', source: 'qr' },
  }));
  assert.equal(correct.statusCode, 302);
  assert.equal(correct.destination, 'https://destination.example/private-path');
  assert.equal(clickWrites, 1);
  assert.equal(redirectIncrements, 1);
});

test('password verification rate-limits repeated failures without exposing the destination', async () => {
  const passwordHash = await bcrypt.hash('correct horse battery', 4);
  replaceMethod(ShortUrl, 'findOne', () => queryPromise(makeShortUrl({ passwordHash })));
  const responses = [];
  for (let attempt = 0; attempt < 9; attempt += 1) {
    responses.push(await invoke(verifyShortUrlPassword, makeRequest({
      method: 'POST',
      ip: '192.0.2.88',
      body: { password: 'wrong-password' },
    })));
  }
  assert.equal(responses.slice(0, 8).every((res) => res.statusCode === 401), true);
  assert.equal(responses[8].statusCode, 429);
  assert.doesNotMatch(responses[8].body, /destination\.example/);
});

test('failed click-event persistence rolls back the atomic click increment', async () => {
  let rollback;
  replaceMethod(ShortUrl, 'findOneAndUpdate', async () => ({ ...makeShortUrl(), totalClicks: 1 }));
  replaceMethod(ShortUrl, 'updateOne', async (...args) => { rollback = args; });
  replaceMethod(Click, 'create', async () => { throw new Error('click persistence failed'); });

  await assert.rejects(invoke(redirectToOriginalUrl, makeRequest()), /click persistence failed/);
  assert.deepEqual(rollback[1], { $inc: { totalClicks: -1 } });
});

test('atomic conditional increments never exceed a concurrent click limit', async () => {
  const clickLimit = 5;
  let storedClicks = 0;
  let clickWrites = 0;
  replaceMethod(ShortUrl, 'findOne', () => queryPromise(makeShortUrl({ maxClicks: clickLimit, totalClicks: 0 })));
  replaceMethod(ShortUrl, 'findOneAndUpdate', async (filter, update) => {
    assert.ok(filter.$and[1].$or.some((condition) => condition.$expr));
    assert.deepEqual(update, { $inc: { totalClicks: 1 } });
    if (storedClicks >= clickLimit) return null;
    storedClicks += 1;
    return makeShortUrl({ maxClicks: clickLimit, totalClicks: storedClicks });
  });
  replaceMethod(ShortUrl, 'findById', () => ({
    lean: async () => makeShortUrl({ maxClicks: clickLimit, totalClicks: storedClicks }),
  }));
  replaceMethod(Click, 'create', async () => { clickWrites += 1; });

  const responses = await Promise.all(Array.from({ length: 30 }, (_, index) => invoke(
    redirectToOriginalUrl,
    makeRequest({ ip: `192.0.2.${index + 1}` })
  )));

  assert.equal(storedClicks, clickLimit);
  assert.equal(clickWrites, clickLimit);
  assert.equal(responses.filter((res) => res.statusCode === 302).length, clickLimit);
  assert.equal(responses.filter((res) => res.statusCode === 410).length, 30 - clickLimit);
});

test('maxClicks=2 counts the first two visits, blocks the third, and appears in analytics', async () => {
  const maxClicks = 2;
  let totalClicks = 0;
  const clickEvents = [];
  replaceMethod(ShortUrl, 'findOne', () => queryPromise(makeShortUrl({ maxClicks, get totalClicks() { return totalClicks; } })));
  replaceMethod(ShortUrl, 'findOneAndUpdate', async (filter, update) => {
    assert.ok(filter.$and[1].$or.some((condition) => condition.$expr));
    assert.deepEqual(update, { $inc: { totalClicks: 1 } });
    if (totalClicks >= maxClicks) return null;
    totalClicks += 1;
    return makeShortUrl({ maxClicks, totalClicks });
  });
  replaceMethod(ShortUrl, 'findById', () => ({
    lean: async () => makeShortUrl({ maxClicks, totalClicks }),
  }));
  replaceMethod(ShortUrl, 'find', () => ({
    select() { return this; },
    sort() { return this; },
    skip() { return this; },
    limit() { return this; },
    lean: async () => [makeShortUrl({ maxClicks, totalClicks })],
  }));
  replaceMethod(ShortUrl, 'countDocuments', async () => 1);
  replaceMethod(Click, 'create', async (click) => { clickEvents.push(click); });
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
        trafficSources: [{ _id: 'direct', clicks: clickEvents.length }],
        qrVsDirect: [{ _id: 'direct', clicks: clickEvents.length }],
        devices: [], browsers: [], operatingSystems: [], countries: [], cities: [],
        weekdays: [], hours: [], daily: [],
        links: [{ _id: shortUrlId, clicksInRange: clickEvents.length, lastClickAt: new Date() }],
      }];
    }
    return [{ _id: shortUrlId, clicks: clickEvents.length }];
  });
  replaceMethod(Click, 'countDocuments', async () => clickEvents.length);

  const visits = [];
  for (let visit = 0; visit < 3; visit += 1) {
    visits.push(await invoke(redirectToOriginalUrl, makeRequest()));
  }

  assert.deepEqual(visits.map((response) => response.statusCode), [302, 302, 410]);
  assert.equal(totalClicks, 2);
  assert.equal(clickEvents.length, 2);
  const analytics = await invoke(getAnalyticsSummary, makeRequest());
  assert.equal(analytics.body.summary.totalClicks, 2);
  assert.equal(analytics.body.summary.directClicks, 2);
});
