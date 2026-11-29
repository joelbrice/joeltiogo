import { render, screen, waitFor } from '@testing-library/react';
import App from './App';
import redirect from './redirect';

// Pretend Joël has filled in his Plausible details.
jest.mock('./data/analytics', () => ({
  analytics: {
    domain: 'example.netlify.app',
    scriptSrc: 'https://plausible.io/js/script.js',
    statsUrl: 'https://plausible.io/share/example.netlify.app?auth=test',
  },
  analyticsEnabled: true,
}));
jest.mock('./redirect', () => jest.fn());

afterEach(() => window.history.pushState({}, '', '/'));

test('analytics script loads once switched on', () => {
  render(<App />);
  const s = document.querySelector('script[data-domain]');
  expect(s).not.toBeNull();
  expect(s.getAttribute('data-domain')).toBe('example.netlify.app');
  expect(s.getAttribute('src')).toBe('https://plausible.io/js/script.js');
});

test('/stats forwards to the password-protected dashboard', async () => {
  window.history.pushState({}, '', '/stats');
  render(<App />);
  await waitFor(() =>
    expect(redirect).toHaveBeenCalledWith('https://plausible.io/share/example.netlify.app?auth=test')
  );
});

test('privacy page explains the visitor statistics', async () => {
  window.history.pushState({}, '', '/privacy');
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Visitor statistics' })).toBeInTheDocument();
  expect(screen.getByText(/stores no IP addresses/)).toBeInTheDocument();
});
