// Visitor statistics: shared logic for the tracking and dashboard functions.
//
// Privacy by design: only daily totals are stored (pages, sources,
// countries, cities, devices, browsers). No IP addresses, cookies or other
// identifiers are kept, so individual visitors cannot be recognised.

const MAX_KEYS = 200; // per list per day, so junk requests can't bloat storage
const OTHER = '(other)';

export const dayKey = (date) => date.toISOString().slice(0, 10);

export const emptyDay = () => ({
  pageviews: 0,
  visits: 0,
  pages: {},
  sources: {},
  countries: {},
  cities: {},
  devices: {},
  browsers: {},
});

const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|whatsapp|curl|wget|python|java\/|go-http|axios|node-fetch/i;

export const isBot = (ua = '') => !ua || BOT.test(ua);

export const deviceType = (ua = '') => {
  if (/iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) return 'Tablet';
  if (/Mobi|iPhone|iPod|Android/i.test(ua)) return 'Mobile';
  return 'Desktop';
};

export const browserName = (ua = '') => {
  if (/Edg\//.test(ua)) return 'Edge';
  if (/OPR\/|Opera/.test(ua)) return 'Opera';
  if (/SamsungBrowser/.test(ua)) return 'Samsung Internet';
  if (/Firefox\/|FxiOS/.test(ua)) return 'Firefox';
  if (/Chrome\/|CriOS/.test(ua)) return 'Chrome';
  if (/Safari\//.test(ua)) return 'Safari';
  return 'Other';
};

// Keep only a clean site path: no query string, fragment or odd characters.
export const cleanPath = (path) => {
  if (typeof path !== 'string' || !path.startsWith('/')) return null;
  const p = path.split(/[?#]/)[0].slice(0, 100);
  return /^\/[A-Za-z0-9/_\-.]*$/.test(p) ? p.replace(/(.)\/$/, '$1') : null;
};

// Turn a referrer URL into just its site name, e.g. "linkedin.com".
export const sourceName = (referrer, siteHost) => {
  if (typeof referrer !== 'string' || !referrer) return 'Direct';
  try {
    const host = new URL(referrer).hostname.replace(/^www\./, '').toLowerCase();
    if (!host || host === (siteHost || '').replace(/^www\./, '').toLowerCase()) return 'Direct';
    if (host === 'lnkd.in' || host.endsWith('linkedin.com')) return 'linkedin.com';
    if (/(^|\.)google\./.test(host)) return 'Google';
    if (/(^|\.)bing\.com$/.test(host)) return 'Bing';
    if (host === 't.co' || host.endsWith('x.com') || host.endsWith('twitter.com')) return 'x.com';
    if (host.endsWith('facebook.com')) return 'facebook.com';
    return host.slice(0, 60);
  } catch {
    return 'Direct';
  }
};

// Build one clean event from the browser's message and Netlify's request info.
export const cleanEvent = (body, { ua, geo, siteHost }) => {
  if (!body || typeof body !== 'object') return null;
  const path = cleanPath(body.path);
  if (!path) return null;
  const entry = body.entry === true;
  const country = (geo && geo.country && geo.country.name) || 'Unknown';
  const city = geo && geo.city ? `${geo.city}, ${country}` : null;
  return {
    path,
    entry,
    source: entry ? sourceName(body.ref, siteHost) : null,
    country,
    city,
    device: deviceType(ua),
    browser: browserName(ua),
  };
};

const bump = (map, key) => {
  if (!key) return;
  const k = key in map || Object.keys(map).length < MAX_KEYS ? key : OTHER;
  map[k] = (map[k] || 0) + 1;
};

// Add one page view to a day's totals. A "visit" is an arrival on the site.
export const addEvent = (day, ev) => {
  const d = { ...emptyDay(), ...day };
  d.pageviews += 1;
  bump(d.pages, ev.path);
  if (ev.entry) {
    d.visits += 1;
    bump(d.sources, ev.source);
    bump(d.countries, ev.country);
    bump(d.cities, ev.city);
    bump(d.devices, ev.device);
    bump(d.browsers, ev.browser);
  }
  return d;
};

const merge = (into, from) => {
  Object.entries(from || {}).forEach(([k, v]) => {
    into[k] = (into[k] || 0) + v;
  });
  return into;
};

const ranked = (map, limit = 10) =>
  Object.entries(map)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([name, count]) => ({ name, count }));

// Combine stored days (oldest first) into the dashboard summary.
export const summarize = (days) => {
  const totals = emptyDay();
  const series = days.map(({ date, data }) => {
    const d = data || emptyDay();
    totals.pageviews += d.pageviews || 0;
    totals.visits += d.visits || 0;
    ['pages', 'sources', 'countries', 'cities', 'devices', 'browsers'].forEach((k) => merge(totals[k], d[k]));
    return { date, visits: d.visits || 0, pageviews: d.pageviews || 0 };
  });
  return {
    visits: totals.visits,
    pageviews: totals.pageviews,
    series,
    pages: ranked(totals.pages),
    sources: ranked(totals.sources),
    countries: ranked(totals.countries),
    cities: ranked(totals.cities),
    devices: ranked(totals.devices),
    browsers: ranked(totals.browsers),
  };
};

// Dates for the last n days, oldest first, ending today (UTC).
export const lastDays = (n, now = new Date()) =>
  Array.from({ length: n }, (_, i) => {
    const d = new Date(now);
    d.setUTCDate(d.getUTCDate() - (n - 1 - i));
    return dayKey(d);
  });
