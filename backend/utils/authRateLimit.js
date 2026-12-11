const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 30;
const attempts = new Map();

export const authRateLimit = (req, res, next) => {
  const now = Date.now();
  const key = `${req.ip || 'unknown'}:${req.baseUrl || ''}${req.path || ''}`;
  const record = attempts.get(key);

  if (!record || now - record.startedAt >= WINDOW_MS) {
    if (attempts.size > 5000) {
      for (const [entryKey, entry] of attempts) {
        if (now - entry.startedAt >= WINDOW_MS) attempts.delete(entryKey);
      }
    }
    attempts.set(key, { startedAt: now, count: 1 });
    return next();
  }

  record.count += 1;
  if (record.count > MAX_ATTEMPTS) {
    const retryAfterSeconds = Math.ceil((WINDOW_MS - (now - record.startedAt)) / 1000);
    res.set('Retry-After', String(retryAfterSeconds));
    return res.status(429).json({
      success: false,
      message: 'Too many attempts. Please try again later.',
    });
  }
  return next();
};

export default authRateLimit;
