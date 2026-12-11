import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import ShortUrl from '../models/ShortUrl.js';
import Click from '../models/Click.js';
import asyncHandler from '../utils/asyncHandler.js';
import { isValidHttpUrl, escapeRegex } from '../utils/validators.js';
import { generateShortCode, validateCustomAlias } from '../utils/shortCodeGenerator.js';

function getBaseUrl() {
  return (process.env.BASE_URL || 'http://localhost:5000').replace(/\/+$/, '');
}

function formatShortUrl(doc) {
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  const { passwordHash, ...safeObj } = obj;
  return {
    ...safeObj,
    passwordProtected: Boolean(passwordHash),
    shortLink: `${getBaseUrl()}/${safeObj.shortCode}`,
  };
}

function badRequest(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

function parseExpiration(value) {
  if (value === null || value === '') return null;
  const parts = typeof value === 'string'
    ? value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|([+-])(\d{2}):(\d{2}))$/)
    : null;
  if (!parts) {
    throw badRequest('Expiration must be a valid date and time with a timezone.');
  }
  const [, yearText, monthText, dayText, hourText, minuteText, secondText = '0', , , , offsetHourText = '0', offsetMinuteText = '0'] = parts;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const second = Number(secondText);
  const offsetHour = Number(offsetHourText);
  const offsetMinute = Number(offsetMinuteText);
  const daysInMonth = month >= 1 && month <= 12
    ? new Date(Date.UTC(year, month, 0)).getUTCDate()
    : 0;
  if (day < 1 || day > daysInMonth || hour > 23 || minute > 59 || second > 59 || offsetHour > 23 || offsetMinute > 59) {
    throw badRequest('Expiration must be a valid date and time.');
  }
  const expiresAt = new Date(value);
  if (Number.isNaN(expiresAt.getTime())) {
    throw badRequest('Expiration must be a valid date and time.');
  }
  if (expiresAt.getTime() <= Date.now()) {
    throw badRequest('Expiration must be in the future.');
  }
  return expiresAt;
}

function parseMaxClicks(value, currentClicks = 0) {
  if (value === null || value === '') return null;
  if (!['number', 'string'].includes(typeof value) || String(value).trim() === '') {
    throw badRequest('Maximum clicks must be a positive whole number.');
  }
  const maxClicks = Number(value);
  if (!Number.isSafeInteger(maxClicks) || maxClicks <= 0) {
    throw badRequest('Maximum clicks must be a positive whole number.');
  }
  if (maxClicks < currentClicks) {
    throw badRequest('Maximum clicks cannot be lower than the current click count.');
  }
  return maxClicks;
}

async function getRestrictionUpdates(body, current = null) {
  const updates = {};
  const totalClicks = current?.totalClicks || 0;

  if (Object.hasOwn(body, 'expiresAt')) updates.expiresAt = parseExpiration(body.expiresAt);
  if (Object.hasOwn(body, 'maxClicks')) updates.maxClicks = parseMaxClicks(body.maxClicks, totalClicks);

  const hasPasswordValue = Object.hasOwn(body, 'password');
  const password = body.password;
  const hasPasswordToggle = Object.hasOwn(body, 'passwordProtected');
  if (hasPasswordToggle && typeof body.passwordProtected !== 'boolean') {
    throw badRequest('Password protection setting is invalid.');
  }
  if (hasPasswordValue && password != null && typeof password !== 'string') {
    throw badRequest('Password must be text.');
  }

  const newPassword = typeof password === 'string' ? password : '';
  if (body.passwordProtected === false) {
    updates.passwordHash = undefined;
  } else if (newPassword) {
    const bytes = Buffer.byteLength(newPassword, 'utf8');
    if (newPassword.length < 8 || newPassword.length > 128 || bytes > 72) {
      throw badRequest('Password must be 8–72 characters and no more than 72 UTF-8 bytes.');
    }
    updates.passwordHash = await bcrypt.hash(newPassword, 12);
  } else if (body.passwordProtected === true && !current?.passwordHash) {
    throw badRequest('Enter a password to enable password protection.');
  }

  return updates;
}

/**
 * POST /api/shorturls
 * Creates a shortened URL with either a custom alias or a unique random code.
 */
export const createShortUrl = asyncHandler(async (req, res) => {
  const { originalUrl, customAlias = '', title = '' } = req.body || {};

  if (!isValidHttpUrl(originalUrl)) {
    const error = new Error('Please enter a valid URL starting with http:// or https://');
    error.statusCode = 400;
    throw error;
  }

  const trimmedAlias = typeof customAlias === 'string' ? customAlias.trim() : '';
  const restrictionUpdates = await getRestrictionUpdates(req.body || {});

  if (trimmedAlias) {
    if (!validateCustomAlias(trimmedAlias)) {
      const error = new Error(
        'Custom alias must be 3-30 characters and contain only letters, numbers, hyphens, or underscores.'
      );
      error.statusCode = 400;
      throw error;
    }

    const existing = await ShortUrl.findOne({ shortCode: trimmedAlias });
    if (existing) {
      const error = new Error('That custom alias is already in use. Please choose another.');
      error.statusCode = 409;
      throw error;
    }

    const created = await ShortUrl.create({
      userId: req.user._id,
      originalUrl: originalUrl.trim(),
      shortCode: trimmedAlias,
      customAlias: trimmedAlias,
      title: typeof title === 'string' ? title.trim() : '',
      ...restrictionUpdates,
    });

    return res.status(201).json({
      success: true,
      message: 'Short URL created successfully.',
      shortUrl: formatShortUrl(created),
    });
  }

  // Generate unique random shortCode with retry protection for concurrent requests
  const maxAttempts = 5;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const code = generateShortCode(7);
    try {
      const created = await ShortUrl.create({
        userId: req.user._id,
        originalUrl: originalUrl.trim(),
        shortCode: code,
        customAlias: null,
        title: typeof title === 'string' ? title.trim() : '',
        ...restrictionUpdates,
      });

      return res.status(201).json({
        success: true,
        message: 'Short URL created successfully.',
        shortUrl: formatShortUrl(created),
      });
    } catch (err) {
      if (err.code === 11000 && attempt < maxAttempts - 1) {
        continue;
      }
      throw err;
    }
  }
});

/**
 * GET /api/shorturls
 * Lists all shortened URLs belonging to the logged-in user.
 */
export const getShortUrls = asyncHandler(async (req, res) => {
  const { search = '', sort = 'newest' } = req.query;

  const query = { userId: req.user._id };

  if (search.trim()) {
    const regex = new RegExp(escapeRegex(search.trim()), 'i');
    query.$or = [
      { title: regex },
      { originalUrl: regex },
      { shortCode: regex },
      { customAlias: regex },
    ];
  }

  let sortOption = { createdAt: -1 };
  if (sort === 'oldest') {
    sortOption = { createdAt: 1 };
  } else if (sort === 'most_clicks') {
    sortOption = { totalClicks: -1, createdAt: -1 };
  }

  const docs = await ShortUrl.find(query).select('+passwordHash').sort(sortOption).lean();
  const shortUrls = docs.map(formatShortUrl);

  res.status(200).json({
    success: true,
    count: shortUrls.length,
    shortUrls,
  });
});

/**
 * GET /api/shorturls/:id
 * Returns a single shortened URL owned by the user along with its recent clicks.
 */
export const getShortUrlById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    const error = new Error('Invalid short URL ID.');
    error.statusCode = 400;
    throw error;
  }

  const shortUrl = await ShortUrl.findOne({ _id: id, userId: req.user._id })
    .select('+passwordHash')
    .lean();
  if (!shortUrl) {
    const error = new Error('Short URL not found.');
    error.statusCode = 404;
    throw error;
  }

  const recentClicks = await Click.find({ shortUrlId: shortUrl._id, userId: req.user._id })
    .sort({ clickedAt: -1 })
    .limit(20)
    .lean();

  res.status(200).json({
    success: true,
    shortUrl: formatShortUrl(shortUrl),
    recentClicks,
  });
});

/**
 * PUT /api/shorturls/:id
 * Updates originalUrl, title, or active status for a short URL owned by the user.
 */
export const updateShortUrl = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    const error = new Error('Invalid short URL ID.');
    error.statusCode = 400;
    throw error;
  }

  const shortUrl = await ShortUrl.findOne({ _id: id, userId: req.user._id })
    .select('+passwordHash');
  if (!shortUrl) {
    const error = new Error('Short URL not found.');
    error.statusCode = 404;
    throw error;
  }

  const body = req.body || {};
  const { originalUrl, title, isActive } = body;

  if (originalUrl !== undefined) {
    if (!isValidHttpUrl(originalUrl)) {
      const error = new Error('Please enter a valid URL starting with http:// or https://');
      error.statusCode = 400;
      throw error;
    }
    shortUrl.originalUrl = originalUrl.trim();
  }

  if (title !== undefined) {
    shortUrl.title = typeof title === 'string' ? title.trim() : '';
  }

  if (isActive !== undefined) {
    shortUrl.isActive = Boolean(isActive);
  }

  Object.assign(shortUrl, await getRestrictionUpdates(body, shortUrl));

  await shortUrl.save();

  res.status(200).json({
    success: true,
    message: 'Short URL updated successfully.',
    shortUrl: formatShortUrl(shortUrl),
  });
});

/**
 * DELETE /api/shorturls/:id
 * Deletes a short URL owned by the user and cleans up its click history.
 */
export const deleteShortUrl = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    const error = new Error('Invalid short URL ID.');
    error.statusCode = 400;
    throw error;
  }

  const shortUrl = await ShortUrl.findOneAndDelete({ _id: id, userId: req.user._id });
  if (!shortUrl) {
    const error = new Error('Short URL not found.');
    error.statusCode = 404;
    throw error;
  }

  await Click.deleteMany({ shortUrlId: shortUrl._id, userId: req.user._id });

  res.status(200).json({
    success: true,
    message: 'Short URL deleted successfully.',
  });
});
