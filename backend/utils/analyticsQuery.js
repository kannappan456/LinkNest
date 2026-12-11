const PRESET_DAYS = new Map([
  ['today', 1],
  ['7d', 7],
  ['30d', 30],
  ['90d', 90],
]);

function badRequest(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

function parseDateOnly(value, label) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw badRequest(`${label} must use YYYY-MM-DD format.`);
  }
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    Number.isNaN(date.getTime()) ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw badRequest(`${label} is not a valid date.`);
  }
  return date;
}

export function parseAnalyticsDateRange(query = {}, now = new Date()) {
  const range = query.range || '7d';
  if (range === 'all') {
    return { key: 'all', label: 'All time', start: null, endExclusive: null, days: null, previous: null };
  }

  const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  let start;
  let endDate;
  let label;
  let days;

  if (range === 'custom') {
    start = parseDateOnly(query.startDate, 'Start date');
    endDate = parseDateOnly(query.endDate, 'End date');
    if (start > endDate) throw badRequest('Start date must be on or before end date.');
    if (endDate > todayStart) throw badRequest('End date cannot be in the future.');
    days = Math.floor((endDate.getTime() - start.getTime()) / 86400000) + 1;
    label = `${query.startDate} to ${query.endDate} (UTC)`;
  } else {
    days = PRESET_DAYS.get(range);
    if (!days) throw badRequest('Range must be today, 7d, 30d, 90d, custom, or all.');
    start = new Date(todayStart.getTime() - (days - 1) * 86400000);
    endDate = todayStart;
    label = range === 'today' ? 'Today (UTC)' : `Last ${days} days (UTC)`;
  }

  const endExclusive = new Date(endDate.getTime() + 86400000);
  const previous = {
    start: new Date(start.getTime() - days * 86400000),
    endExclusive: start,
  };

  return { key: range, label, start, endExclusive, days, previous };
}

export function buildAnalyticsMatch(userId, range, shortUrlId) {
  const match = { userId };
  if (range?.start && range?.endExclusive) {
    match.clickedAt = { $gte: range.start, $lt: range.endExclusive };
  }
  if (shortUrlId) match.shortUrlId = shortUrlId;
  return match;
}

export function parseAnalyticsPagination(query = {}) {
  const page = query.page === undefined ? 1 : Number(query.page);
  const limit = query.limit === undefined ? 20 : Number(query.limit);
  if (!Number.isSafeInteger(page) || page < 1) throw badRequest('Page must be a positive whole number.');
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
    throw badRequest('Limit must be a whole number between 1 and 100.');
  }
  return { page, limit, skip: (page - 1) * limit };
}
