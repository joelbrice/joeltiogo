// Records one page view as daily totals (see netlify/lib/stats.mjs).
// Called by the website at /.netlify/functions/track.
import { getStore } from '@netlify/blobs';
import { addEvent, cleanEvent, dayKey, emptyDay, isBot } from '../lib/stats.mjs';

const reply = (status) => new Response(null, { status });

export const handleTrack = async (req, context, store, now = new Date()) => {
  if (req.method !== 'POST') return reply(405);

  // Count the live site only, not deploy previews.
  const deployContext = context && context.deploy && context.deploy.context;
  if (deployContext && deployContext !== 'production') return reply(204);

  // Only accept messages sent by this website.
  const siteHost = new URL(req.url).host;
  const origin = req.headers.get('origin');
  if (origin) {
    try {
      if (new URL(origin).host !== siteHost) return reply(403);
    } catch {
      return reply(403);
    }
  }

  // Skip bots and visitors whose browser asks not to be tracked.
  const ua = req.headers.get('user-agent') || '';
  if (isBot(ua) || req.headers.get('dnt') === '1' || req.headers.get('sec-gpc') === '1') {
    return reply(204);
  }

  let body;
  try {
    const text = await req.text();
    if (text.length > 1000) return reply(413);
    body = JSON.parse(text);
  } catch {
    return reply(400);
  }

  const event = cleanEvent(body, { ua, geo: context && context.geo, siteHost });
  if (!event) return reply(400);

  const key = dayKey(now);
  const day = (await store.get(key, { type: 'json' })) || emptyDay();
  await store.setJSON(key, addEvent(day, event));
  return reply(204);
};

export default async (req, context) =>
  handleTrack(req, context, getStore({ name: 'visitor-stats', consistency: 'strong' }));
