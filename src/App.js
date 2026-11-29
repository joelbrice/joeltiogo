import React, { Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import styled from 'styled-components';
import Nav from './components/Navbar';
import Footer from './components/Footer';
import Expertise from './components/expertise';
import Insights from './components/Insights';
import { t } from './theme';
import { analytics, analyticsEnabled } from './data/analytics';

// Lazy load components for better performance
const About = React.lazy(() => import('./components/About'));
const Home = React.lazy(() => import('./components/Home'));
const NotFound = React.lazy(() => import('./components/NotFound'));
const Article = React.lazy(() => import('./components/Article'));
const Privacy = React.lazy(() => import('./components/Privacy'));
const Stats = React.lazy(() => import('./components/Stats'));

const AppContainer = styled.div`
  min-height: 100vh;
  display: flex;
  flex-direction: column;
`;

const MainContent = styled.main`
  flex: 1;
`;

const LoadingContainer = styled.div`
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 60vh;
  font-family: ${t.mono};
  font-size: 0.95rem;
  color: ${t.muted};
`;

const LoadingFallback = () => (
  <LoadingContainer role="status">loading…</LoadingContainer>
);

// Start each new page at the top.
// Loads the Plausible script once, only when analytics is switched on.
const useAnalytics = () => {
  useEffect(() => {
    if (!analyticsEnabled || document.querySelector('script[data-domain]')) return;
    const s = document.createElement('script');
    s.defer = true;
    s.dataset.domain = analytics.domain;
    s.src = analytics.scriptSrc;
    document.head.appendChild(s);
  }, []);
};

const ScrollToTop = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

function App() {
  useAnalytics();
  return (
    <BrowserRouter>
      <ScrollToTop />
      <AppContainer>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <Nav />
        <MainContent id="main" tabIndex={-1}>
          <Suspense fallback={<LoadingFallback />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/about" element={<About />} />
              <Route path="/expertise" element={<Expertise />} />
              <Route path="/insights" element={<Insights />} />
              <Route path="/insights/:slug" element={<Article />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="/stats" element={<Stats />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </MainContent>
        <Footer />
      </AppContainer>
    </BrowserRouter>
  );
}

export default App;
