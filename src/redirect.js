// Sends the browser to another address (kept separate so tests can mock it).
export default function redirect(url) {
  window.location.replace(url);
}
