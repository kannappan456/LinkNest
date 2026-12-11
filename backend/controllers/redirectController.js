import ShortUrl from '../models/ShortUrl.js';
import Click from '../models/Click.js';
import bcrypt from 'bcryptjs';
import asyncHandler from '../utils/asyncHandler.js';
import { isValidHttpUrl } from '../utils/validators.js';
import { normalizeClickMetadata } from '../utils/clickMetadata.js';

const PREVIEW_BOT_REGEX =
  /(whatsapp|slackbot|slack-imgproxy|discordbot|telegrambot|twitterbot|facebookexternalhit|facebot|linkedinbot|skypeuripreview|skype|microsoftpreview|microsoft office|ms-office|teams|outlook|thunderbird|cfnetwork|applebot|googlebot|bingbot|embedly|iframely|vkshare|pinterest|snapchat|bitlybot|linkpreview|unfurl|headlesschrome|crawler|spider)/i;
const PASSWORD_ATTEMPT_LIMIT = 8;
const PASSWORD_ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const passwordAttempts = new Map();

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

function sendErrorResponse(req, res, statusCode, title, message) {
  const safeTitle = escapeHtml(title);
  const safeMessage = escapeHtml(message);
  res.set('Cache-Control', 'no-store');
  if (req.accepts(['html', 'json']) === 'html') {
    return res.status(statusCode).send(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${statusCode} — LinkNest</title>
    <style>
      body { font-family: system-ui, sans-serif; background: #f2f2f2; color: #292929; display: grid; place-items: center; min-height: 100vh; margin: 0; padding: 24px; }
      .box { background: #fff; border: 1px solid #e8e8e8; border-radius: 10px; padding: 32px; max-width: 440px; text-align: center; box-shadow: 0 4px 12px rgba(15,23,42,0.06); }
      .mark { width: 42px; height: 5px; background: linear-gradient(90deg,#F28C38,#E94B4B); border-radius: 3px; margin: 0 auto 18px; }
      h1 { margin: 0 0 8px; font-size: 1.4rem; }
      p { margin: 0; color: #666; font-size: 0.95rem; }
    </style>
  </head>
  <body>
    <div class="box">
      <div class="mark"></div>
      <h1>${safeTitle}</h1>
      <p>${safeMessage}</p>
    </div>
  </body>
</html>`);
  }

  return res.status(statusCode).json({
    success: false,
    message: safeMessage,
  });
}

function sendPasswordPage(req, res, shortUrl, { statusCode = 200, message = '' } = {}) {
  const source = req.body?.source === 'qr' || req.query?.source === 'qr' ? 'qr' : 'direct';
  const action = `/api/shorturls/${encodeURIComponent(shortUrl.shortCode)}/unlock`;
  res.set({
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
  });
  return res.status(statusCode).type('html').send(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Protected link — LinkNest</title>
    <style>
      * { box-sizing: border-box; }
      body { font-family: system-ui, sans-serif; background: #f2f2f2; color: #292929; display: grid; place-items: center; min-height: 100vh; margin: 0; padding: 24px; }
      main { width: min(100%, 430px); background: #fff; border: 1px solid #e8e8e8; border-radius: 10px; padding: 30px; box-shadow: 0 4px 16px rgba(0,0,0,.08); }
      .brand { display: flex; align-items: center; gap: 9px; color: #E07820; font-size: .86rem; font-weight: 750; margin-bottom: 24px; }
      .brand-mark { width: 23px; height: 23px; display: grid; place-items: center; color: white; background: #F28C38; border-radius: 6px; }
      .eyebrow { color: #E94B4B; font-size: .66rem; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; }
      h1 { margin: 5px 0 7px; font-size: 1.35rem; overflow-wrap: anywhere; }
      p { margin: 0 0 20px; color: #666; font-size: .9rem; }
      label { display: block; margin-bottom: 6px; color: #555; font-size: .8rem; font-weight: 650; }
      input { width: 100%; padding: 11px 12px; border: 1px solid #ddd; border-radius: 6px; font: inherit; }
      input:focus { outline: 3px solid rgba(242,140,56,.2); border-color: #F28C38; }
      button { width: 100%; margin-top: 12px; padding: 11px; border: 0; border-radius: 6px; background: #F28C38; color: #fff; font: inherit; font-weight: 700; cursor: pointer; }
      button:hover { background: #E07820; }
      .error { margin: 0 0 14px; padding: 10px 12px; border: 1px solid #FECACA; border-radius: 6px; background: #FEF2F2; color: #B91C1C; font-size: .84rem; }
      footer { margin-top: 22px; color: #888; font-size: .72rem; text-align: center; }
    </style>
  </head>
  <body>
    <main>
      <div class="brand"><span class="brand-mark">L</span>LinkNest</div>
      <span class="eyebrow">Password protected</span>
      <h1>${escapeHtml(shortUrl.title || 'This link is protected')}</h1>
      <p>Enter the password provided by the link owner to continue.</p>
      ${message ? `<div class="error" role="alert">${escapeHtml(message)}</div>` : ''}
      <form method="post" action="${action}" autocomplete="on">
        <input type="hidden" name="source" value="${source}" />
        <label for="link-password">Password</label>
        <input id="link-password" name="password" type="password" minlength="8" maxlength="72" autocomplete="current-password" required autofocus />
        <button type="submit">Unlock link</button>
      </form>
      <footer>Protected by LinkNest</footer>
    </main>
  </body>
</html>`);
}

function getRestrictionFailure(shortUrl, now = Date.now()) {
  if (!shortUrl || !shortUrl.isActive) {
    return { title: 'Short Link Paused', message: 'This short URL has been paused by its owner.' };
  }
  if (shortUrl.expiresAt && new Date(shortUrl.expiresAt).getTime() <= now) {
    return { title: 'Link Expired', message: 'This short link has expired and is no longer available.' };
  }
  if (Number.isFinite(shortUrl.maxClicks) && shortUrl.totalClicks >= shortUrl.maxClicks) {
    return { title: 'Click Limit Reached', message: 'This short link has reached its maximum number of visits.' };
  }
  return null;
}

function getEligibleRedirectFilter(shortUrlId, now) {
  return {
    _id: shortUrlId,
    isActive: true,
    $and: [
      {
        $or: [
          { expiresAt: null },
          { expiresAt: { $exists: false } },
          { expiresAt: { $gt: now } },
        ],
      },
      {
        $or: [
          { maxClicks: null },
          { maxClicks: { $exists: false } },
          { $expr: { $gt: ['$maxClicks', '$totalClicks'] } },
        ],
      },
    ],
  };
}

function getClickSource(req) {
  return req.body?.source === 'qr' || req.query?.source === 'qr' ? 'qr' : 'direct';
}

function passwordAttemptKey(req, shortUrlId) {
  return `${shortUrlId}:${req.ip || req.socket?.remoteAddress || 'unknown'}`;
}

function consumePasswordAttempt(req, shortUrlId) {
  const now = Date.now();
  const key = passwordAttemptKey(req, shortUrlId);
  let attempt = passwordAttempts.get(key);
  if (!attempt || attempt.resetAt <= now) {
    attempt = { count: 0, resetAt: now + PASSWORD_ATTEMPT_WINDOW_MS };
  }
  if (attempt.count >= PASSWORD_ATTEMPT_LIMIT) {
    passwordAttempts.set(key, attempt);
    return false;
  }
  attempt.count += 1;
  passwordAttempts.set(key, attempt);
  if (passwordAttempts.size > 5000) {
    for (const [attemptKey, value] of passwordAttempts) {
      if (value.resetAt <= now) passwordAttempts.delete(attemptKey);
    }
  }
  return true;
}

async function recordSuccessfulRedirect(req, res, shortUrl, source, logDiag = () => {}) {
  const now = new Date();
  const incremented = await ShortUrl.findOneAndUpdate(
    getEligibleRedirectFilter(shortUrl._id, now),
    { $inc: { totalClicks: 1 } },
    { returnDocument: 'after' }
  );

  if (!incremented) {
    const current = await ShortUrl.findById(shortUrl._id).lean();
    const failure = getRestrictionFailure(current);
    if (failure) {
      logDiag('restriction_reached', false);
      return sendErrorResponse(req, res, 410, failure.title, failure.message);
    }
    return sendErrorResponse(req, res, 410, 'Short Link Unavailable', 'This short link is no longer available.');
  }

  const rawReferer = req.get('referer') || '';
  const referrer = rawReferer ? rawReferer.slice(0, 255) : 'Direct';
  try {
    await Click.create({
      shortUrlId: shortUrl._id,
      userId: shortUrl.userId,
      clickedAt: now,
      referrer,
      source,
      ...normalizeClickMetadata({
        userAgent: req.get('user-agent') || '',
        referrer,
        source,
      }),
    });
  } catch (error) {
    await ShortUrl.updateOne(
      { _id: shortUrl._id, totalClicks: { $gt: 0 } },
      { $inc: { totalClicks: -1 } }
    );
    throw error;
  }

  logDiag('genuine_navigation', true);
  return res.redirect(302, incremented.originalUrl || shortUrl.originalUrl);
}

/**
 * Returns true when the request is a browser prefetch, prerender, or
 * background fetch probe rather than a real user page navigation.
 */
function isPrefetchRequest(req) {
  const purpose = (req.get('purpose') || '').toLowerCase();
  const secPurpose = (req.get('sec-purpose') || '').toLowerCase();
  const xPurpose = (req.get('x-purpose') || '').toLowerCase();
  const xMoz = (req.get('x-moz') || '').toLowerCase();
  const secFetchMode = (req.get('sec-fetch-mode') || '').toLowerCase();
  const secFetchDest = (req.get('sec-fetch-dest') || '').toLowerCase();
  const userAgent = (req.get('user-agent') || '').toLowerCase();
  const accept = (req.get('accept') || '').toLowerCase();

  if (
    purpose.includes('prefetch') ||
    secPurpose.includes('prefetch') ||
    secPurpose.includes('prerender') ||
    xPurpose.includes('preview') ||
    xMoz.includes('prefetch')
  ) {
    return true;
  }

  // Modern browsers send Sec-Fetch-Mode: navigate + Sec-Fetch-Dest: document for real visits.
  // Background browser probes (cors / no-cors with Sec-Fetch-Dest: empty) must not count as clicks.
  if (
    secFetchMode &&
    secFetchMode !== 'navigate' &&
    secFetchDest &&
    secFetchDest !== 'document' &&
    secFetchDest !== 'frame' &&
    secFetchDest !== 'iframe'
  ) {
    return true;
  }

  // Browser-like User-Agents performing background fetches without requesting HTML
  if (
    userAgent.includes('mozilla/5.0') &&
    !isPreviewBot(userAgent) &&
    accept &&
    !accept.includes('text/html')
  ) {
    return true;
  }

  return false;
}

/**
 * Returns true when the User-Agent belongs to a known link-preview
 * unfurler, messaging previewer, or search crawler.
 */
function isPreviewBot(userAgent = '') {
  return PREVIEW_BOT_REGEX.test(userAgent);
}

/**
 * GET /:shortCode
 * Public redirection endpoint. Validates active status and URL safety,
 * records a click event for genuine visits, increments totalClicks, and redirects (HTTP 302).
 */
export const redirectToOriginalUrl = asyncHandler(async (req, res) => {
  const { shortCode } = req.params;

  const logDiag = (classification, clickRecorded) => {
    if (process.env.DEBUG_REDIRECT !== 'true') return;
    console.log(
      '[REDIRECT_DIAG]',
      JSON.stringify({
        timestamp: new Date().toISOString(),
        method: req.method,
        shortCode,
        purpose: req.get('purpose') || '',
        secPurpose: req.get('sec-purpose') || '',
        xPurpose: req.get('x-purpose') || '',
        xMoz: req.get('x-moz') || '',
        secFetchMode: req.get('sec-fetch-mode') || '',
        secFetchDest: req.get('sec-fetch-dest') || '',
        secFetchSite: req.get('sec-fetch-site') || '',
        accept: req.get('accept') || '',
        classification,
        clickRecorded,
      })
    );
  };

  // Express routes HEAD requests through app.get handlers; never count HEAD as a click.
  if (req.method === 'HEAD' || isPrefetchRequest(req)) {
    logDiag(req.method === 'HEAD' ? 'head' : 'prefetch', false);
    return res.status(204).end();
  }

  const shortUrl = await ShortUrl.findOne({ shortCode }).select('+passwordHash');

  if (!shortUrl) {
    logDiag('not_found', false);
    return sendErrorResponse(
      req,
      res,
      404,
      'Short Link Not Found',
      'The short URL you visited does not exist or has been removed.'
    );
  }

  const restrictionFailure = getRestrictionFailure(shortUrl);
  if (restrictionFailure) {
    logDiag('restriction_reached', false);
    return sendErrorResponse(req, res, 410, restrictionFailure.title, restrictionFailure.message);
  }

  if (shortUrl.passwordHash) {
    logDiag('password_required', false);
    return sendPasswordPage(req, res, shortUrl);
  }

  // Guard against open redirect vulnerabilities
  if (!isValidHttpUrl(shortUrl.originalUrl)) {
    logDiag('invalid_url', false);
    return sendErrorResponse(
      req,
      res,
      400,
      'Invalid Destination',
      'The destination URL for this short link is not valid.'
    );
  }

  // Allow link-preview bots to follow the redirect without inflating click analytics
  if (isPreviewBot(req.get('user-agent'))) {
    logDiag('preview_bot', false);
    return res.redirect(302, shortUrl.originalUrl);
  }

  return recordSuccessfulRedirect(req, res, shortUrl, getClickSource(req), logDiag);
});

export const verifyShortUrlPassword = asyncHandler(async (req, res) => {
  const { shortCode } = req.params;
  const shortUrl = await ShortUrl.findOne({ shortCode }).select('+passwordHash');
  if (!shortUrl) {
    return sendErrorResponse(req, res, 404, 'Short Link Not Found', 'This short link is unavailable.');
  }

  const restrictionFailure = getRestrictionFailure(shortUrl);
  if (restrictionFailure) {
    return sendErrorResponse(req, res, 410, restrictionFailure.title, restrictionFailure.message);
  }
  if (!shortUrl.passwordHash) {
    return sendErrorResponse(req, res, 400, 'Unable to Unlock Link', 'This link could not be unlocked.');
  }

  const attemptKey = passwordAttemptKey(req, shortUrl._id);
  if (!consumePasswordAttempt(req, shortUrl._id)) {
    return sendPasswordPage(req, res, shortUrl, {
      statusCode: 429,
      message: 'Too many attempts. Please wait a while and try again.',
    });
  }

  const password = req.body?.password;
  const validPasswordInput = typeof password === 'string'
    && password.length >= 8
    && password.length <= 128
    && Buffer.byteLength(password, 'utf8') <= 72;
  const passwordMatches = validPasswordInput && await bcrypt.compare(password, shortUrl.passwordHash);
  if (!passwordMatches) {
    return sendPasswordPage(req, res, shortUrl, {
      statusCode: 401,
      message: 'That password did not unlock this link. Try again.',
    });
  }

  passwordAttempts.delete(attemptKey);
  if (!isValidHttpUrl(shortUrl.originalUrl)) {
    return sendErrorResponse(req, res, 400, 'Invalid Destination', 'The destination URL for this short link is not valid.');
  }
  return recordSuccessfulRedirect(req, res, shortUrl, getClickSource(req));
});
