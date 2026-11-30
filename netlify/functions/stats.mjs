// Returns the visitor statistics for the private /stats page, but only to
// someone who knows the code saved in Netlify as the STATS_PIN variable.
// Called by the website at /.netlify/functions/stats.
import { createHash, timingSafeEqual } from 'node:crypto';
import { getStore } from '@netlify/blobs';
import { emptyDay, lastDays, summarize } from '../lib/stats.mjs';

const MAX_FAILS_PER_HOUR = 10;
const RANGES = [7, 30, 90];

const json = (status, data) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

const digest = (s) => createHash('sha256').update(String(s)).digest();
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const handleStats = async (req, { pin, days, auth, now = new Date(), delayMs = 1000 }) => {
  if (req.method !== 'POST') return json(405, { error: 'method' });

  // Refuse to run without a reasonably strong code.
  if (!pin || pin.length < 8) return json(503, { error: 'not-configured' });

  // Lock for the rest of the hour after too many wrong codes.
  const failKey = `fails-${now.toISOString().slice(0, 13)}`;
  const fails = Number((await auth.get(failKey)) || 0);
  if (fails >= MAX_FAILS_PER_HOUR) return json(429, { error: 'locked' });

  let body;
  try {
    body = await req.json();
  } catch {
    return json(400, { error: 'bad-request' });
  }

  const given = body && typeof body.pin === 'string' ? body.pin : '';
  if (!timingSafeEqual(digest(given), digest(pin))) {
    await auth.set(failKey, String(fails + 1));
    await sleep(delayMs);
    return json(401, { error: 'wrong-code' });
  }

  const n = RANGES.includes(body.days) ? body.days : 30;
  const dates = lastDays(n, now);
  const stored = await Promise.all(dates.map((date) => days.get(date, { type: 'json' })));
  return json(200, summarize(dates.map((date, i) => ({ date, data: stored[i] || emptyDay() }))));
};

const envPin = () =>
  (globalThis.Netlify && globalThis.Netlify.env && globalThis.Netlify.env.get('STATS_PIN')) ||
  process.env.STATS_PIN;

export default async (req) =>
  handleStats(req, {
    pin: envPin(),
    days: getStore({ name: 'visitor-stats', consistency: 'strong' }),
    auth: getStore({ name: 'stats-auth', consistency: 'strong' }),
  });
