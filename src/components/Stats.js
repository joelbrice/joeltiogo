import React, { useEffect } from 'react';
import { analytics } from '../data/analytics';
import redirect from '../redirect';
import usePageTitle from '../usePageTitle';
import { Section, Inner, Lead } from '../theme';
import NotFound from './NotFound';

// Private shortcut: /stats forwards to the password-protected Plausible
// dashboard. The password is checked by Plausible, not by this site.
const Stats = () => {
  usePageTitle(analytics.statsUrl ? 'Analytics' : 'Page not found');

  useEffect(() => {
    if (analytics.statsUrl) redirect(analytics.statsUrl);
  }, []);

  if (!analytics.statsUrl) return <NotFound />;

  return (
    <Section>
      <Inner>
        <Lead>
          Opening the analytics dashboard… <a href={analytics.statsUrl}>Continue</a>
        </Lead>
      </Inner>
    </Section>
  );
};

export default Stats;
