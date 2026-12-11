import { UAParser } from 'ua-parser-js';

const SEARCH_HOSTS = [
  'google.', 'bing.com', 'search.yahoo.', 'duckduckgo.com', 'baidu.com', 'yandex.', 'ecosia.org',
];

const SOCIAL_HOSTS = [
  'facebook.com', 'instagram.com', 'twitter.com', 'x.com', 'linkedin.com', 'reddit.com',
  'tiktok.com', 'pinterest.com', 'youtube.com', 'youtu.be', 'whatsapp.com', 't.me',
];

function matchesHost(hostname, domains) {
  return domains.some((domain) => {
    if (domain.endsWith('.')) {
      const labels = hostname.split('.');
      return labels.some((_, index) => labels.slice(index).join('.').startsWith(domain));
    }
    return hostname === domain || hostname.endsWith(`.${domain}`);
  });
}

export function normalizeClickMetadata({ userAgent = '', referrer = '', source = 'direct' } = {}) {
  const parsed = new UAParser(userAgent).getResult();
  const detectedType = parsed.device.type;
  const device = ['mobile', 'tablet'].includes(detectedType)
    ? detectedType
    : userAgent ? 'desktop' : 'unknown';

  let trafficSource = 'unknown';
  if (source === 'qr') {
    trafficSource = 'qr';
  } else if (!referrer || referrer === 'Direct') {
    trafficSource = 'direct';
  } else {
    try {
      const hostname = new URL(referrer).hostname.toLowerCase();
      if (matchesHost(hostname, SEARCH_HOSTS)) trafficSource = 'search';
      else if (matchesHost(hostname, SOCIAL_HOSTS)) trafficSource = 'social';
      else trafficSource = 'external';
    } catch {
      trafficSource = 'unknown';
    }
  }

  return {
    device,
    browser: parsed.browser.name?.slice(0, 40) || 'Unknown',
    operatingSystem: parsed.os.name?.slice(0, 40) || 'Unknown',
    country: 'Unknown',
    city: 'Unknown',
    trafficSource,
  };
}