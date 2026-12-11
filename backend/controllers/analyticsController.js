import mongoose from 'mongoose';
import ShortUrl from '../models/ShortUrl.js';
import Click from '../models/Click.js';
import asyncHandler from '../utils/asyncHandler.js';
import {
  buildAnalyticsMatch,
  parseAnalyticsDateRange,
  parseAnalyticsPagination,
} from '../utils/analyticsQuery.js';

function getBaseUrl() {
  return (process.env.BASE_URL || 'http://localhost:5000').replace(/\/+$/, '');
}

function getTrafficSourceExpression() {
  return {
    $switch: {
      branches: [
        { case: { $eq: ['$source', 'qr'] }, then: 'qr' },
        {
          case: {
            $and: [
              { $eq: ['$source', 'direct'] },
              { $in: [{ $ifNull: ['$referrer', 'Direct'] }, ['', 'Direct']] },
            ],
          },
          then: 'direct',
        },
      ],
      default: { $ifNull: ['$trafficSource', 'unknown'] },
    },
  };
}

function getBreakdownStages() {
  return {
    trafficSources: [
      { $group: { _id: getTrafficSourceExpression(), clicks: { $sum: 1 } } },
      { $sort: { clicks: -1, _id: 1 } },
    ],
    qrVsDirect: [
      {
        $group: {
          _id: {
            $switch: {
              branches: [
                { case: { $eq: ['$source', 'qr'] }, then: 'qr' },
                { case: { $eq: ['$source', 'direct'] }, then: 'direct' },
              ],
              default: 'unknown',
            },
          },
          clicks: { $sum: 1 },
        },
      },
    ],
    qrDirectDaily: [
      {
        $group: {
          _id: {
            date: { $dateToString: { format: '%Y-%m-%d', date: '$clickedAt', timezone: 'UTC' } },
            source: {
              $switch: {
                branches: [
                  { case: { $eq: ['$source', 'qr'] }, then: 'qr' },
                  { case: { $eq: ['$source', 'direct'] }, then: 'direct' },
                ],
                default: 'unknown',
              },
            },
          },
          clicks: { $sum: 1 },
        },
      },
      { $sort: { '_id.date': 1 } },
    ],
    devices: [
      { $group: { _id: { $ifNull: ['$device', 'unknown'] }, clicks: { $sum: 1 } } },
      { $sort: { clicks: -1, _id: 1 } },
    ],
    browsers: [
      { $group: { _id: { $ifNull: ['$browser', 'Unknown'] }, clicks: { $sum: 1 } } },
      { $sort: { clicks: -1, _id: 1 } },
    ],
    operatingSystems: [
      { $group: { _id: { $ifNull: ['$operatingSystem', 'Unknown'] }, clicks: { $sum: 1 } } },
      { $sort: { clicks: -1, _id: 1 } },
    ],
    countries: [
      { $group: { _id: { $ifNull: ['$country', 'Unknown'] }, clicks: { $sum: 1 } } },
      { $sort: { clicks: -1, _id: 1 } },
    ],
    cities: [
      {
        $group: {
          _id: {
            country: { $ifNull: ['$country', 'Unknown'] },
            city: { $ifNull: ['$city', 'Unknown'] },
          },
          clicks: { $sum: 1 },
        },
      },
      { $sort: { clicks: -1, '_id.country': 1, '_id.city': 1 } },
      { $limit: 20 },
    ],
    weekdays: [
      { $group: { _id: { $subtract: [{ $dayOfWeek: '$clickedAt' }, 1] }, clicks: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ],
    hours: [
      { $group: { _id: { $hour: '$clickedAt' }, clicks: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ],
    daily: [
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$clickedAt', timezone: 'UTC' } },
          clicks: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ],
    links: [
      {
        $group: {
          _id: '$shortUrlId',
          clicksInRange: { $sum: 1 },
          lastClickAt: { $max: '$clickedAt' },
        },
      },
      { $sort: { clicksInRange: -1, lastClickAt: -1 } },
      { $limit: 5 },
    ],
  };
}

async function aggregateAnalytics(match) {
  const [result = {}] = await Click.aggregate([
    { $match: match },
    { $facet: getBreakdownStages() },
  ]);
  return result;
}

function formatBreakdown(items = [], fallback = 'Unknown') {
  return items.map(({ _id, clicks }) => ({
    label: _id === undefined || _id === null || _id === '' ? fallback : String(_id),
    clicks,
  }));
}

function makeDailySeries(items, range, earliestClick, now) {
  const counts = new Map(items.map(({ _id, clicks }) => [_id, clicks]));
  let firstDay = range.start;
  if (!firstDay && earliestClick) {
    const date = new Date(earliestClick);
    firstDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  }
  if (!firstDay) return [];

  const lastDay = range.endExclusive
    ? new Date(range.endExclusive.getTime() - 86400000)
    : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const numberOfDays = Math.floor((lastDay.getTime() - firstDay.getTime()) / 86400000) + 1;
  if (numberOfDays < 1) return [];

  return Array.from({ length: numberOfDays }, (_, offset) => {
    const date = new Date(firstDay.getTime() + offset * 86400000);
    const key = date.toISOString().slice(0, 10);
    return {
      date: key,
      label: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }),
      clicks: counts.get(key) || 0,
    };
  });
}

function makeComparison(currentClicks, previousClicks) {
  if (previousClicks === 0) {
    return {
      currentClicks,
      previousClicks,
      changePercent: currentClicks === 0 ? 0 : null,
      direction: currentClicks === 0 ? 'unchanged' : 'new',
    };
  }
  const changePercent = Number((((currentClicks - previousClicks) / previousClicks) * 100).toFixed(1));
  return {
    currentClicks,
    previousClicks,
    changePercent,
    direction: changePercent > 0 ? 'up' : changePercent < 0 ? 'down' : 'unchanged',
  };
}

function throwNotFound(message) {
  const error = new Error(message);
  error.statusCode = 404;
  throw error;
}

function formatHourly(items = []) {
  const counts = new Map(items.map(({ _id, clicks }) => [_id, clicks]));
  return Array.from({ length: 24 }, (_, hour) => ({
    hour,
    label: `${String(hour).padStart(2, '0')}:00 UTC`,
    clicks: counts.get(hour) || 0,
  }));
}

function formatCities(items = []) {
  return items.map(({ _id, clicks }) => ({
    country: _id.country || 'Unknown',
    city: _id.city || 'Unknown',
    clicks,
  }));
}

function formatQrDirectDaily(items = [], dailyItems = []) {
  const counts = new Map();
  for (const { _id, clicks } of items) {
    const row = counts.get(_id.date) || { date: _id.date, qrClicks: 0, directClicks: 0, unknownClicks: 0 };
    if (_id.source === 'qr') row.qrClicks = clicks;
    else if (_id.source === 'direct') row.directClicks = clicks;
    else row.unknownClicks = clicks;
    counts.set(_id.date, row);
  }
  for (const { _id } of dailyItems) {
    if (!counts.has(_id)) counts.set(_id, { date: _id, qrClicks: 0, directClicks: 0, unknownClicks: 0 });
  }
  return [...counts.values()].sort((first, second) => first.date.localeCompare(second.date));
}

function buildLinkPerformance(linkDocs, linkTotals, allTimeTotals) {
  return linkDocs.map((link) => {
    const clickStats = linkTotals.get(link._id.toString());
    const allTimeClicks = allTimeTotals.get(link._id.toString()) || 0;
    return {
      ...link,
      shortLink: `${getBaseUrl()}/${link.shortCode}`,
      totalClicks: allTimeClicks,
      clicksInRange: clickStats?.clicksInRange || 0,
      allTimeClicks,
      lastClickAt: clickStats?.lastClickAt || null,
    };
  });
}

async function getMostClickedLinks(facets, userId) {
  const topStats = (facets.links || []).slice(0, 5);
  if (!topStats.length) return [];
  const ids = topStats.map((item) => item._id);
  const links = await ShortUrl.find({ userId, _id: { $in: ids } })
    .select('title shortCode originalUrl totalClicks isActive')
    .lean();
  const linksById = new Map(links.map((link) => [link._id.toString(), link]));
  return topStats.flatMap((stats) => {
    const link = linksById.get(stats._id.toString());
    if (!link) return [];
    return [{
      ...link,
      shortLink: `${getBaseUrl()}/${link.shortCode}`,
      totalClicks: stats.clicksInRange,
      clicksInRange: stats.clicksInRange,
      allTimeClicks: link.totalClicks || 0,
      lastClickAt: stats.lastClickAt || null,
    }];
  });
}

function formatSourceCounts(facets, clicksInRange) {
  const sourceCounts = Object.fromEntries((facets.qrVsDirect || []).map(({ _id, clicks }) => [_id, clicks]));
  const qrClicks = sourceCounts.qr || 0;
  const directClicks = sourceCounts.direct || 0;
  const unknownClicks = sourceCounts.unknown || 0;
  return {
    qrClicks,
    directClicks,
    unknownClicks,
    qrClickPercentage: clicksInRange ? Number(((qrClicks / clicksInRange) * 100).toFixed(1)) : 0,
    directClickPercentage: clicksInRange ? Number(((directClicks / clicksInRange) * 100).toFixed(1)) : 0,
    unknownClickPercentage: clicksInRange ? Number(((unknownClicks / clicksInRange) * 100).toFixed(1)) : 0,
  };
}

export const getAnalyticsSummary = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const range = parseAnalyticsDateRange(req.query);
  const pagination = parseAnalyticsPagination(req.query);
  const now = new Date();
  const match = buildAnalyticsMatch(userId, range);
  const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const tomorrowStart = new Date(todayStart.getTime() + 86400000);

  const [allTimeClicks, clicksInRange, clicksToday, shortUrlCount, activeShortUrls, linkDocs, facets, earliestClick, previousClicks] = await Promise.all([
    Click.countDocuments({ userId }),
    Click.countDocuments(match),
    Click.countDocuments({ userId, clickedAt: { $gte: todayStart, $lt: tomorrowStart } }),
    ShortUrl.countDocuments({ userId }),
    ShortUrl.countDocuments({
      userId,
      isActive: true,
      $and: [
        { $or: [{ expiresAt: null }, { expiresAt: { $exists: false } }, { expiresAt: { $gt: now } }] },
        { $or: [{ maxClicks: null }, { maxClicks: { $exists: false } }, { $expr: { $gt: ['$maxClicks', '$totalClicks'] } }] },
      ],
    }),
    ShortUrl.find({ userId })
      .select('title shortCode originalUrl totalClicks isActive expiresAt maxClicks createdAt')
      .sort({ totalClicks: -1, createdAt: -1 })
      .skip(pagination.skip)
      .limit(pagination.limit)
      .lean(),
    aggregateAnalytics(match),
    range.key === 'all'
      ? Click.findOne({ userId }).sort({ clickedAt: 1 }).select('clickedAt').lean()
      : Promise.resolve(null),
    range.previous
      ? Click.countDocuments({ userId, clickedAt: { $gte: range.previous.start, $lt: range.previous.endExclusive } })
      : Promise.resolve(null),
  ]);

  const pageLinkCounts = linkDocs.length
    ? await Click.aggregate([
      { $match: { ...match, shortUrlId: { $in: linkDocs.map((link) => link._id) } } },
      {
        $group: {
          _id: '$shortUrlId',
          clicksInRange: { $sum: 1 },
          lastClickAt: { $max: '$clickedAt' },
        },
      },
    ])
    : [];
  const linkTotals = new Map(pageLinkCounts.map((item) => [item._id.toString(), item]));
  const allTimeLinkCounts = linkDocs.length
    ? await Click.aggregate([
      { $match: { userId, shortUrlId: { $in: linkDocs.map((link) => link._id) } } },
      { $group: { _id: '$shortUrlId', clicks: { $sum: 1 } } },
    ])
    : [];
  const allTimeTotals = new Map(allTimeLinkCounts.map((item) => [item._id.toString(), item.clicks]));
  const linkPerformance = buildLinkPerformance(linkDocs, linkTotals, allTimeTotals);
  const sourceCounts = formatSourceCounts(facets, clicksInRange);
  const mostClickedUrls = await getMostClickedLinks(facets, userId);
  const periodDays = range.days || Math.max(1, Math.ceil((now.getTime() - (earliestClick?.clickedAt?.getTime?.() || now.getTime())) / 86400000) + 1);
  const comparison = previousClicks === null ? null : makeComparison(clicksInRange, previousClicks);

  res.status(200).json({
    success: true,
    range: {
      key: range.key,
      label: range.label,
      startDate: range.start?.toISOString().slice(0, 10) || null,
      endDate: range.endExclusive ? new Date(range.endExclusive.getTime() - 86400000).toISOString().slice(0, 10) : null,
      timezone: 'UTC',
      days: periodDays,
    },
    summary: {
      totalShortUrls: shortUrlCount,
      activeShortUrls,
      totalClicks: allTimeClicks,
      clicksToday,
      clicksInRange,
      averageDailyClicks: Number((clicksInRange / periodDays).toFixed(2)),
      uniqueVisitors: null,
      uniqueVisitorsAvailable: false,
      ...sourceCounts,
    },
    comparison,
    clicksPerDay: makeDailySeries(facets.daily || [], range, earliestClick?.clickedAt, now),
    qrDirectClicksPerDay: formatQrDirectDaily(facets.qrDirectDaily, facets.daily),
    weekdayDistribution: formatBreakdown(facets.weekdays).map((item) => ({
      ...item,
      label: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][Number(item.label)] || item.label,
    })),
    hourlyDistribution: formatHourly(facets.hours),
    trafficSourceBreakdown: formatBreakdown(facets.trafficSources),
    deviceBreakdown: formatBreakdown(facets.devices),
    browserBreakdown: formatBreakdown(facets.browsers),
    operatingSystemBreakdown: formatBreakdown(facets.operatingSystems),
    countryBreakdown: formatBreakdown(facets.countries),
    cityBreakdown: formatCities(facets.cities),
    geographyAvailable: false,
    mostClickedUrls,
    recentClicks: await Click.find(match)
      .select('shortUrlId clickedAt referrer source trafficSource device browser operatingSystem country city')
      .sort({ clickedAt: -1 })
      .limit(15)
      .populate('shortUrlId', 'title shortCode originalUrl')
      .lean(),
    linkPerformance,
    pagination: {
      page: pagination.page,
      limit: pagination.limit,
      totalItems: shortUrlCount,
      totalPages: Math.ceil(shortUrlCount / pagination.limit),
    },
  });
});

export const getLinkAnalytics = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    const error = new Error('Invalid short URL ID.');
    error.statusCode = 400;
    throw error;
  }

  const userId = req.user._id;
  const [shortUrl, range] = await Promise.all([
    ShortUrl.findOne({ _id: id, userId }).select('title shortCode originalUrl totalClicks isActive').lean(),
    Promise.resolve(parseAnalyticsDateRange(req.query)),
  ]);
  if (!shortUrl) throwNotFound('Short URL not found.');

  const pagination = parseAnalyticsPagination(req.query);
  const match = buildAnalyticsMatch(userId, range, new mongoose.Types.ObjectId(id));
  const [clicksInRange, allTimeClicks, facets, clicks, lastClick] = await Promise.all([
    Click.countDocuments(match),
    Click.countDocuments({ userId, shortUrlId: shortUrl._id }),
    aggregateAnalytics(match),
    Click.find(match)
      .select('clickedAt referrer source trafficSource device browser operatingSystem country city')
      .sort({ clickedAt: -1 })
      .skip(pagination.skip)
      .limit(pagination.limit)
      .lean(),
    Click.findOne({ userId, shortUrlId: shortUrl._id }).sort({ clickedAt: -1 }).select('clickedAt').lean(),
  ]);
  const sourceCounts = formatSourceCounts(facets, clicksInRange);

  res.status(200).json({
    success: true,
    range: { key: range.key, label: range.label, timezone: 'UTC' },
    link: {
      ...shortUrl,
      shortLink: `${getBaseUrl()}/${shortUrl.shortCode}`,
      totalClicks: allTimeClicks,
      clicksInRange,
      lastClickAt: lastClick?.clickedAt || null,
    },
    summary: {
      qrClicks: sourceCounts.qrClicks,
      directClicks: sourceCounts.directClicks,
      unknownClicks: sourceCounts.unknownClicks,
      qrClickPercentage: sourceCounts.qrClickPercentage,
      directClickPercentage: sourceCounts.directClickPercentage,
      unknownClickPercentage: sourceCounts.unknownClickPercentage,
    },
    dailyClicks: (facets.daily || []).map(({ _id, clicks: count }) => ({ date: _id, clicks: count })),
    trafficSourceBreakdown: formatBreakdown(facets.trafficSources),
    deviceBreakdown: formatBreakdown(facets.devices),
    browserBreakdown: formatBreakdown(facets.browsers),
    operatingSystemBreakdown: formatBreakdown(facets.operatingSystems),
    countryBreakdown: formatBreakdown(facets.countries),
    cityBreakdown: formatCities(facets.cities),
    geographyAvailable: false,
    clicks: clicks.map((click) => ({
      _id: click._id,
      clickedAt: click.clickedAt,
      referrer: click.referrer,
      source: click.source || 'unknown',
      trafficSource: click.trafficSource || 'unknown',
      device: click.device || 'unknown',
      browser: click.browser || 'Unknown',
      operatingSystem: click.operatingSystem || 'Unknown',
      country: click.country || 'Unknown',
      city: click.city || 'Unknown',
    })),
    pagination: {
      page: pagination.page,
      limit: pagination.limit,
      totalItems: clicksInRange,
      totalPages: Math.ceil(clicksInRange / pagination.limit),
    },
  });
});
