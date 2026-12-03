import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import App from './App';

test('mobile menu opens and shows the contact link', () => {
  render(<App />);
  expect(screen.queryByRole('link', { name: 'Get in touch' })).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Open menu' }));

  expect(screen.getByRole('button', { name: 'Close menu' })).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getAllByRole('link', { name: 'Get in touch' })[0]).toHaveAttribute(
    'href',
    'mailto:tiogojoel@gmail.com'
  );
  // The panel must not sit inside the frosted header, or mobile browsers
  // squeeze it into the header strip and the menu looks transparent.
  expect(screen.getByRole('banner')).not.toContainElement(document.getElementById('mobile-menu'));
});

test('home page introduces Joël', async () => {
  render(<App />);
  expect(
    await screen.findByRole('heading', { level: 1, name: /Joël Tiogo/ })
  ).toBeInTheDocument();
});

test('insights articles open as full pages', async () => {
  window.history.pushState({}, '', '/insights/battery-passports');
  render(<App />);
  expect(
    await screen.findByRole('heading', { level: 1, name: /Digital Battery Passports/ })
  ).toBeInTheDocument();
  expect(screen.getByText(/is not legal advice/)).toBeInTheDocument();
  window.history.pushState({}, '', '/');
});

test('McKinsey.org Forward badge links to its Credly verification page', async () => {
  render(<App />);
  const badge = await screen.findByRole('link', { name: /McKinsey\.org Forward Program.*verify on Credly/i });
  expect(badge).toHaveAttribute(
    'href',
    'https://www.credly.com/badges/9fc66d90-473f-4d39-8a82-35baef122ade'
  );
});

test('each page sets its own browser-tab title', async () => {
  window.history.pushState({}, '', '/about');
  render(<App />);
  await screen.findByRole('heading', { level: 1, name: /Strategist with an engineer/ });
  // The title is set in an effect that runs just after the page renders.
  await waitFor(() => expect(document.title).toBe('About — Joël Tiogo'));
  window.history.pushState({}, '', '/');
});

test('privacy page explains hosting and visitor rights', async () => {
  window.history.pushState({}, '', '/privacy');
  render(<App />);
  expect(await screen.findByRole('heading', { level: 1, name: 'Privacy' })).toBeInTheDocument();
  expect(screen.getByText(/hosted by Netlify/)).toBeInTheDocument();
  expect(screen.getByText(/right to lodge a complaint/)).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Visitor statistics' })).toBeInTheDocument();
  window.history.pushState({}, '', '/');
});

const SAMPLE = {
  visits: 12,
  pageviews: 30,
  series: [
    { date: '2026-11-28', visits: 5, pageviews: 11 },
    { date: '2026-11-29', visits: 7, pageviews: 19 },
  ],
  pages: [{ name: '/', count: 12 }],
  sources: [{ name: 'linkedin.com', count: 6 }],
  countries: [{ name: 'Germany', count: 8 }],
  cities: [{ name: 'Frankfurt, Germany', count: 4 }],
  devices: [{ name: 'Mobile', count: 7 }],
  browsers: [{ name: 'Chrome', count: 9 }],
};

test('/stats asks for the code and shows the statistics after a correct code', async () => {
  global.fetch = jest.fn().mockResolvedValue({ ok: true, status: 200, json: async () => SAMPLE });
  window.history.pushState({}, '', '/stats');
  render(<App />);
  fireEvent.change(await screen.findByLabelText('Code'), { target: { value: 'correct-horse-42' } });
  fireEvent.click(screen.getByRole('button', { name: 'Show statistics' }));
  expect(await screen.findByText('linkedin.com')).toBeInTheDocument();
  expect(screen.getByText('Frankfurt, Germany')).toBeInTheDocument();
  expect(screen.getByRole('img', { name: /29 Nov: 7 visits, 19 page views/ })).toBeInTheDocument();
  const [url, init] = global.fetch.mock.calls[0];
  expect(url).toBe('/.netlify/functions/stats');
  expect(JSON.parse(init.body)).toEqual({ pin: 'correct-horse-42', days: 30 });
  window.history.pushState({}, '', '/');
});

test('/stats shows a clear message for a wrong code', async () => {
  global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 401, json: async () => ({}) });
  window.history.pushState({}, '', '/stats');
  render(<App />);
  fireEvent.change(await screen.findByLabelText('Code'), { target: { value: 'wrong' } });
  fireEvent.click(screen.getByRole('button', { name: 'Show statistics' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('That code is not correct.');
  window.history.pushState({}, '', '/');
});
