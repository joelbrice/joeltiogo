// Built-in, cookie-free visitor statistics (server side: netlify/functions).
const ENDPOINT = '/.netlify/functions/track';
const IGNORE_KEY = 'stats:ignore-this-device';

let firstView = true;

export const isDeviceIgnored = () => {
  try {
    return window.localStorage.getItem(IGNORE_KEY) === '1';
  } catch {
    return false;
  }
};

// Lets Joël leave his own visits out of the statistics on this device.
export const setDeviceIgnored = (ignored) => {
  try {
    if (ignored) window.localStorage.setItem(IGNORE_KEY, '1');
    else window.localStorage.removeItem(IGNORE_KEY);
  } catch {
    // Storage unavailable (private mode): nothing to remember.
  }
};

// Reports one page view. The first view of a page load counts as a visit
// and carries the referring site; later in-site navigation adds page views.
export const trackPageview = (path) => {
  if (process.env.NODE_ENV !== 'production') return;
  if (path.startsWith('/stats') || isDeviceIgnored()) return;
  if (navigator.doNotTrack === '1' || navigator.globalPrivacyControl) return;

  const body = JSON.stringify({ path, ref: firstView ? document.referrer : '', entry: firstView });
  firstView = false;

  try {
    if (navigator.sendBeacon) {
      navigator.sendBeacon(ENDPOINT, new Blob([body], { type: 'application/json' }));
    } else {
      fetch(ENDPOINT, { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'application/json' } });
    }
  } catch {
    // Statistics must never break the site.
  }
};
