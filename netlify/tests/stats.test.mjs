// Run with: npm run test:functions
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handleTrack } from '../functions/track.mjs';
import { handleStats } from '../functions/stats.mjs';
import { addEvent, cleanEvent, emptyDay, sourceName, cleanPath, deviceType, browserName } from '../lib/stats.mjs';

// In-memory stand-in for a Netlify Blobs store.
const memoryStore = () => {
  const m = new Map();
  return {
    m,
    async get(key, opts = {}) {
      if (!m.has(key)) return null;
      return opts.type === 'json' ? JSON.parse(m.get(key)) : m.get(key);
    },
    async set(key, value) { m.set(key, String(value)); },
    async setJSON(key, value) { m.set(key, JSON.stringify(value)); },
  };
};

const SITE = 'https://joeltiogo.netlify.app';
const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const PROD = { deploy: { context: 'production' }, geo: { city: 'Frankfurt', country: { code: 'DE', name: 'Germany' } } };
const NOW = new Date('2026-11-29T10:00:00Z');

const trackReq = (body, headers = {}) =>
  new Request(`${SITE}/.netlify/functions/track`, {
    method: 'POST',
    headers: { 'user-agent': CHROME, origin: SITE, ...headers },
    body: JSON.stringify(body),
  });

test('a first page view counts as a visit with source, location, device and browser', async () => {
  const store = memoryStore();
  const res = await handleTrack(trackReq({ path: '/about', ref: 'https://www.linkedin.com/feed/', entry: true }), PROD, store, NOW);
  assert.equal(res.status, 204);
  const day = JSON.parse(store.m.get('2026-11-29'));
  assert.equal(day.visits, 1);
  assert.equal(day.pageviews, 1);
  assert.deepEqual(day.pages, { '/about': 1 });
  assert.deepEqual(day.sources, { 'linkedin.com': 1 });
  assert.deepEqual(day.countries, { Germany: 1 });
  assert.deepEqual(day.cities, { 'Frankfurt, Germany': 1 });
  assert.deepEqual(day.devices, { Desktop: 1 });
  assert.deepEqual(day.browsers, { Chrome: 1 });
});

test('later page views in the same visit add page views only', async () => {
  const store = memoryStore();
  await handleTrack(trackReq({ path: '/', ref: '', entry: true }), PROD, store, NOW);
  await handleTrack(trackReq({ path: '/expertise', entry: false }), PROD, store, NOW);
  const day = JSON.parse(store.m.get('2026-11-29'));
  assert.equal(day.visits, 1);
  assert.equal(day.pageviews, 2);
  assert.deepEqual(day.sources, { Direct: 1 });
});

test('no IP address or user agent is stored', async () => {
  const store = memoryStore();
  await handleTrack(trackReq({ path: '/', entry: true }, { 'x-nf-client-connection-ip': '203.0.113.7' }), { ...PROD, ip: '203.0.113.7' }, store, NOW);
  const raw = store.m.get('2026-11-29');
  assert.ok(!raw.includes('203.0.113.7'));
  assert.ok(!raw.includes('Mozilla'));
});

test('ignored: bots, Do Not Track, deploy previews, other websites, junk', async () => {
  const store = memoryStore();
  const ok = { path: '/', entry: true };
  assert.equal((await handleTrack(trackReq(ok, { 'user-agent': 'LinkedInBot/1.0' }), PROD, store, NOW)).status, 204);
  assert.equal((await handleTrack(trackReq(ok, { dnt: '1' }), PROD, store, NOW)).status, 204);
  assert.equal((await handleTrack(trackReq(ok, { 'sec-gpc': '1' }), PROD, store, NOW)).status, 204);
  assert.equal((await handleTrack(trackReq(ok), { deploy: { context: 'deploy-preview' } }, store, NOW)).status, 204);
  assert.equal((await handleTrack(trackReq(ok, { origin: 'https://evil.example' }), PROD, store, NOW)).status, 403);
  assert.equal((await handleTrack(trackReq({ path: 'javascript:alert(1)' }), PROD, store, NOW)).status, 400);
  assert.equal(store.m.size, 0);
});

test('helpers: paths, sources, devices, browsers', () => {
  assert.equal(cleanPath('/about?utm=x#top'), '/about');
  assert.equal(cleanPath('/insights/'), '/insights');
  assert.equal(cleanPath('https://x.com'), null);
  assert.equal(sourceName('https://lnkd.in/abc', 'joeltiogo.netlify.app'), 'linkedin.com');
  assert.equal(sourceName('https://www.google.de/', 'joeltiogo.netlify.app'), 'Google');
  assert.equal(sourceName('https://joeltiogo.netlify.app/about', 'joeltiogo.netlify.app'), 'Direct');
  assert.equal(deviceType(IPHONE), 'Mobile');
  assert.equal(browserName(IPHONE), 'Safari');
  assert.equal(browserName(CHROME), 'Chrome');
});

test('lists are capped so junk requests cannot bloat storage', () => {
  let day = emptyDay();
  for (let i = 0; i < 250; i += 1) {
    day = addEvent(day, cleanEvent({ path: `/p${i}` }, { ua: CHROME, geo: null, siteHost: 'x' }));
  }
  assert.equal(Object.keys(day.pages).length, 201); // 200 + "(other)"
  assert.equal(day.pages['(other)'], 50);
});

const statsReq = (body) =>
  new Request(`${SITE}/.netlify/functions/stats`, { method: 'POST', body: JSON.stringify(body) });

test('dashboard data needs the right code', async () => {
  const days = memoryStore();
  const auth = memoryStore();
  await days.setJSON('2026-11-29', addEvent(emptyDay(), cleanEvent({ path: '/', entry: true }, { ua: CHROME, geo: PROD.geo, siteHost: 'x' })));
  const opts = { pin: 'correct-horse-42', days, auth, now: NOW, delayMs: 0 };

  const wrong = await handleStats(statsReq({ pin: 'nope', days: 7 }), opts);
  assert.equal(wrong.status, 401);

  const right = await handleStats(statsReq({ pin: 'correct-horse-42', days: 7 }), opts);
  assert.equal(right.status, 200);
  const data = await right.json();
  assert.equal(data.visits, 1);
  assert.equal(data.series.length, 7);
  assert.equal(data.series[6].date, '2026-11-29');
  assert.deepEqual(data.countries, [{ name: 'Germany', count: 1 }]);
});

test('locks after 10 wrong codes in an hour, and refuses a weak or missing code', async () => {
  const auth = memoryStore();
  const opts = { pin: 'correct-horse-42', days: memoryStore(), auth, now: NOW, delayMs: 0 };
  for (let i = 0; i < 10; i += 1) await handleStats(statsReq({ pin: `bad${i}` }), opts);
  assert.equal((await handleStats(statsReq({ pin: 'correct-horse-42' }), opts)).status, 429);
  assert.equal((await handleStats(statsReq({ pin: 'x' }), { ...opts, pin: '1234' })).status, 503);
  assert.equal((await handleStats(statsReq({ pin: 'x' }), { ...opts, pin: undefined })).status, 503);
});
