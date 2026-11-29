// Visitor statistics with Plausible Analytics (cookieless, EU-hosted).
// Everything stays switched off while these values are empty.
export const analytics = {
  // From the script snippet Plausible shows for the site, e.g.
  // <script defer data-domain="joeltiogo.netlify.app" src="https://plausible.io/js/script.js">
  domain: '',
  scriptSrc: '',

  // Password-protected shared dashboard link, created in Plausible under
  // Site settings → Visibility → Shared links (set a password there).
  // Opening /stats on this site forwards to it.
  statsUrl: '',
};

export const analyticsEnabled = Boolean(analytics.domain && analytics.scriptSrc);
