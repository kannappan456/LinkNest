import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import express from 'express';
import cors from 'cors';
import { errorHandler } from '../middleware/errorMiddleware.js';
import { createCorsOptions } from '../utils/corsOptions.js';

let server;
let baseUrl;

before(async () => {
  const app = express();
  app.use(cors(createCorsOptions({
    NODE_ENV: 'development',
    CLIENT_URL: 'http://localhost:5173,http://localhost:5174',
  })));
  app.get('/api/test', (req, res) => res.json({ success: true }));
  app.post('/api/test', (req, res) => res.json({ success: true }));
  app.use(errorHandler);
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

test('allows localhost and loopback Vite origins in development', async () => {
  for (const origin of ['http://localhost:5173', 'http://127.0.0.1:5173']) {
    const response = await fetch(`${baseUrl}/api/test`, { headers: { Origin: origin } });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('access-control-allow-origin'), origin);
    assert.equal(response.headers.get('access-control-allow-credentials'), 'true');
  }
});

test('allows requests without Origin for local and server-to-server clients', async () => {
  const response = await fetch(`${baseUrl}/api/test`);
  assert.equal(response.status, 200);
});

test('handles Authorization and JSON OPTIONS preflight for both dev origins', async () => {
  for (const origin of ['http://localhost:5173', 'http://127.0.0.1:5173']) {
    const response = await fetch(`${baseUrl}/api/test`, {
      method: 'OPTIONS',
      headers: {
        Origin: origin,
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'authorization,content-type',
      },
    });
    assert.equal(response.status, 204);
    assert.equal(response.headers.get('access-control-allow-origin'), origin);
    assert.equal(response.headers.get('access-control-allow-credentials'), 'true');
    assert.match(response.headers.get('access-control-allow-methods'), /OPTIONS/);
    assert.match(response.headers.get('access-control-allow-headers'), /authorization/i);
    assert.match(response.headers.get('access-control-allow-headers'), /content-type/i);
  }
});

test('rejects unknown development origins', async () => {
  const response = await fetch(`${baseUrl}/api/test`, {
    headers: { Origin: 'https://untrusted.example' },
  });
  assert.equal(response.status, 403);
  assert.equal((await response.json()).message, 'Not allowed by CORS policy');
});

test('production only allows explicitly configured origins', async () => {
  const options = createCorsOptions({
    NODE_ENV: 'production',
    CLIENT_URL: 'https://app.linknest.example/,http://localhost:5173,http://127.0.0.1:5173',
  });
  const checkOrigin = (origin) => new Promise((resolve) => {
    options.origin(origin, (error, allowed) => resolve({ error, allowed }));
  });

  assert.deepEqual(await checkOrigin('https://app.linknest.example'), { error: null, allowed: true });
  assert.equal((await checkOrigin('http://127.0.0.1:5173')).error.statusCode, 403);
  assert.equal((await checkOrigin('http://localhost:5173')).error.statusCode, 403);
  assert.deepEqual(await checkOrigin(undefined), { error: null, allowed: true });
});