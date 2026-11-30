import React, { useState } from 'react';
import styled from 'styled-components';
import usePageTitle from '../usePageTitle';
import { t, Section, Inner, Eyebrow, H1, H2, Lead, Body } from '../theme';
import { isDeviceIgnored, setDeviceIgnored } from '../tracking';

// Private dashboard for the built-in visitor statistics. The code is checked
// by the server function (netlify/functions/stats.mjs), never in the browser.
const ENDPOINT = '/.netlify/functions/stats';
const RANGES = [7, 30, 90];
const MARK = t.ink; // single-series mark colour

const ERRORS = {
  401: 'That code is not correct.',
  429: 'Too many wrong attempts. Please try again in an hour.',
  503: 'The statistics code is not set up yet. Add STATS_PIN (at least 8 characters) in Netlify.',
};

const fmtDate = (iso, opts = { day: 'numeric', month: 'short' }) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { ...opts, timeZone: 'UTC' });

const fmt = (n) => n.toLocaleString('en-GB');

/* ---------- Layout ---------- */

const Wrap = styled(Inner)`
  max-width: 960px;
`;

const Form = styled.form`
  max-width: 420px;
  display: grid;
  gap: 0.8rem;

  label {
    font-weight: 500;
    color: ${t.ink};
  }

  input {
    font: inherit;
    padding: 0.8rem 0.9rem;
    border: 1.5px solid #c9ced6;
    border-radius: 6px;
  }

  input:focus-visible {
    outline: 3px solid ${t.accent};
    outline-offset: 1px;
  }
`;

const Button = styled.button`
  font: inherit;
  font-weight: 500;
  padding: 0.8rem 1.2rem;
  border-radius: 6px;
  border: 1.5px solid ${t.ink};
  background: ${({ $ghost }) => ($ghost ? 'transparent' : t.ink)};
  color: ${({ $ghost }) => ($ghost ? t.ink : '#fff')};
  cursor: pointer;

  &[aria-pressed='true'] {
    background: ${t.ink};
    color: #fff;
  }

  &:focus-visible {
    outline: 3px solid ${t.accent};
    outline-offset: 2px;
  }

  &:disabled {
    opacity: 0.6;
    cursor: wait;
  }
`;

const ErrorText = styled.p`
  margin: 0;
  color: #9b2c2c;
  font-size: 0.95rem;
`;

const Toolbar = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
  margin: 1.5rem 0 2rem;

  .spacer {
    flex: 1;
  }
`;

const Frame = styled.div`
  opacity: ${({ $busy }) => ($busy ? 0.5 : 1)};
  transition: opacity 0.2s ease;
`;

const Tiles = styled.div`
  display: grid;
  gap: 0.6rem;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin-bottom: 2.5rem;

  @media ${t.tablet} {
    gap: 1rem;
  }
`;

const Tile = styled.div`
  border: 1px solid ${t.line};
  border-radius: ${t.radius};
  padding: 0.8rem 0.8rem;

  @media ${t.tablet} {
    padding: 1.2rem 1.3rem;
  }

  span {
    display: block;
    color: ${t.muted};
    font-size: 0.8rem;

    @media ${t.tablet} {
      font-size: 0.9rem;
    }
  }

  strong {
    display: block;
    font-family: ${t.serif};
    font-weight: 600;
    font-size: clamp(1.7rem, 7vw, 3rem);
    line-height: 1.1;
    color: ${t.ink};
  }
`;

/* ---------- Daily chart ---------- */

const ChartBox = styled.div`
  position: relative;
  border: 1px solid ${t.line};
  border-radius: ${t.radius};
  padding: 1.2rem 1.2rem 0.8rem;
  margin-bottom: 1rem;
`;

const Plot = styled.div`
  position: relative;
  height: 180px;
  display: flex;
  align-items: flex-end;
  gap: 2px;
  border-bottom: 1px solid #c9ced6;

  &::before {
    content: '';
    position: absolute;
    left: 0;
    right: 0;
    top: 0;
    border-top: 1px dashed ${t.line};
  }
`;

const Slot = styled.div`
  flex: 1;
  height: 100%;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  cursor: default;
  outline: none;

  &:hover > span,
  &:focus-visible > span {
    opacity: 0.75;
  }

  &:focus-visible {
    box-shadow: inset 0 0 0 2px ${t.accent};
    border-radius: 4px;
  }
`;

const Bar = styled.span`
  display: block;
  width: 100%;
  max-width: 24px;
  background: ${MARK};
  border-radius: 4px 4px 0 0;
  min-height: ${({ $zero }) => ($zero ? '0' : '2px')};
`;

const Axis = styled.div`
  display: flex;
  justify-content: space-between;
  font-size: 0.8rem;
  color: ${t.muted};
  margin-top: 0.4rem;
`;

const MaxLabel = styled.span`
  position: absolute;
  top: 0.4rem;
  right: 1.2rem;
  font-size: 0.8rem;
  color: ${t.muted};
`;

const Tip = styled.div`
  position: absolute;
  top: -0.6rem;
  background: #fff;
  border: 1px solid ${t.line};
  border-radius: 6px;
  box-shadow: 0 8px 20px rgba(14, 26, 43, 0.12);
  padding: 0.5rem 0.7rem;
  font-size: 0.85rem;
  white-space: nowrap;
  pointer-events: none;
  z-index: 2;

  strong {
    color: ${t.ink};
  }

  span {
    color: ${t.muted};
  }
`;

/* ---------- Ranked lists ---------- */

const Lists = styled.div`
  display: grid;
  gap: 1.2rem;
  margin-top: 2.5rem;

  @media ${t.tablet} {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  @media ${t.laptop} {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
`;

const ListCard = styled.section`
  border: 1px solid ${t.line};
  border-radius: ${t.radius};
  padding: 1.1rem 1.2rem;

  h3 {
    font-size: 1rem;
    color: ${t.ink};
    margin: 0 0 0.8rem;
  }

  ol {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 0.65rem;
  }

  .row {
    display: flex;
    justify-content: space-between;
    gap: 1rem;
    font-size: 0.92rem;
    color: ${t.text};
  }

  .name {
    overflow-wrap: anywhere;
  }

  .count {
    color: ${t.ink};
    font-variant-numeric: tabular-nums;
  }

  .track {
    margin-top: 0.3rem;
    height: 6px;
  }

  .fill {
    height: 6px;
    background: ${MARK};
    border-radius: 0 3px 3px 0;
  }

  .empty {
    color: ${t.muted};
    font-size: 0.9rem;
  }
`;

const Table = styled.table`
  width: 100%;
  border-collapse: collapse;
  font-size: 0.9rem;
  margin-top: 0.8rem;

  th,
  td {
    text-align: left;
    padding: 0.4rem 0.5rem;
    border-bottom: 1px solid ${t.line};
  }

  td + td,
  th + th {
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
`;

const Note = styled.p`
  margin-top: 2rem;
  font-size: 0.88rem;
  color: ${t.muted};
`;

/* ---------- Pieces ---------- */

// Keep the tooltip inside the chart near its left and right edges.
const tipPosition = (fraction) => {
  const shift = fraction < 0.25 ? '0%' : fraction > 0.75 ? '-100%' : '-50%';
  return { left: `${fraction * 100}%`, transform: `translate(${shift}, -100%)` };
};

const DailyChart = ({ series }) => {
  const [active, setActive] = useState(null);
  const max = Math.max(1, ...series.map((d) => d.visits));
  const point = active !== null ? series[active] : null;

  return (
    <ChartBox>
      <H2 as="h3" style={{ fontSize: '1rem', fontFamily: 'inherit', margin: '0 0 0.8rem' }}>
        Visits per day
      </H2>
      <MaxLabel>{fmt(max)}</MaxLabel>
      <Plot onMouseLeave={() => setActive(null)}>
        {series.map((d, i) => (
          <Slot
            key={d.date}
            tabIndex={0}
            role="img"
            aria-label={`${fmtDate(d.date)}: ${d.visits} visits, ${d.pageviews} page views`}
            onMouseEnter={() => setActive(i)}
            onFocus={() => setActive(i)}
            onBlur={() => setActive(null)}
          >
            <Bar $zero={d.visits === 0} style={{ height: `${(d.visits / max) * 100}%` }} />
          </Slot>
        ))}
        {point && (
          <Tip style={tipPosition((active + 0.5) / series.length)}>
            <strong>{fmt(point.visits)}</strong> <span>visits</span> · <strong>{fmt(point.pageviews)}</strong>{' '}
            <span>page views</span>
            <br />
            <span>{fmtDate(point.date, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
          </Tip>
        )}
      </Plot>
      <Axis>
        <span>{fmtDate(series[0].date)}</span>
        <span>{fmtDate(series[series.length - 1].date)}</span>
      </Axis>
    </ChartBox>
  );
};

const RankedList = ({ title, items }) => {
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <ListCard>
      <h3>{title}</h3>
      {items.length === 0 ? (
        <p className="empty">Nothing yet.</p>
      ) : (
        <ol>
          {items.map((item) => (
            <li key={item.name}>
              <div className="row">
                <span className="name">{item.name}</span>
                <span className="count">{fmt(item.count)}</span>
              </div>
              <div className="track" aria-hidden="true">
                <div className="fill" style={{ width: `${(item.count / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ol>
      )}
    </ListCard>
  );
};

/* ---------- Page ---------- */

const Stats = () => {
  usePageTitle('Analytics');
  const [pin, setPin] = useState('');
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ignored, setIgnored] = useState(isDeviceIgnored());

  const load = async (range, code = pin) => {
    setBusy(true);
    setError('');
    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: code, days: range }),
      });
      if (!res.ok) {
        setError(ERRORS[res.status] || 'The statistics service is not reachable right now.');
        if (res.status === 401 || res.status === 429) setData(null);
        return;
      }
      setData(await res.json());
      setDays(range);
    } catch {
      setError('The statistics service is not reachable right now.');
    } finally {
      setBusy(false);
    }
  };

  const toggleIgnore = (e) => {
    setDeviceIgnored(e.target.checked);
    setIgnored(e.target.checked);
  };

  if (!data) {
    return (
      <Section>
        <Wrap>
          <Eyebrow>Private</Eyebrow>
          <H1 style={{ fontSize: 'clamp(2rem, 5vw, 2.6rem)' }}>Visitor statistics</H1>
          <Lead>Enter your code to see who is visiting the site.</Lead>
          <Form
            onSubmit={(e) => {
              e.preventDefault();
              if (pin) load(days);
            }}
          >
            <label htmlFor="stats-code">Code</label>
            <input
              id="stats-code"
              type="password"
              autoComplete="current-password"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
            />
            <Button type="submit" disabled={busy || !pin}>
              {busy ? 'Checking…' : 'Show statistics'}
            </Button>
            {error && <ErrorText role="alert">{error}</ErrorText>}
          </Form>
        </Wrap>
      </Section>
    );
  }

  const perVisit = data.visits ? (data.pageviews / data.visits).toFixed(1) : '0';

  return (
    <Section>
      <Wrap>
        <Eyebrow>Private</Eyebrow>
        <H1 style={{ fontSize: 'clamp(2rem, 5vw, 2.6rem)' }}>Visitor statistics</H1>

        <Toolbar role="group" aria-label="Time range">
          {RANGES.map((r) => (
            <Button key={r} $ghost aria-pressed={days === r} disabled={busy} onClick={() => load(r)}>
              Last {r} days
            </Button>
          ))}
          <span className="spacer" />
          <Button
            $ghost
            onClick={() => {
              setData(null);
              setPin('');
            }}
          >
            Sign out
          </Button>
        </Toolbar>
        {error && <ErrorText role="alert">{error}</ErrorText>}

        <Frame $busy={busy}>
          <Tiles>
            <Tile>
              <span>Visits</span>
              <strong>{fmt(data.visits)}</strong>
            </Tile>
            <Tile>
              <span>Page views</span>
              <strong>{fmt(data.pageviews)}</strong>
            </Tile>
            <Tile>
              <span>Pages per visit</span>
              <strong>{perVisit}</strong>
            </Tile>
          </Tiles>

          <DailyChart series={data.series} />
          <details>
            <summary style={{ cursor: 'pointer', color: t.text }}>Show as table</summary>
            <Table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Visits</th>
                  <th>Page views</th>
                </tr>
              </thead>
              <tbody>
                {[...data.series].reverse().map((d) => (
                  <tr key={d.date}>
                    <td>{fmtDate(d.date, { weekday: 'short', day: 'numeric', month: 'short' })}</td>
                    <td>{fmt(d.visits)}</td>
                    <td>{fmt(d.pageviews)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </details>

          <Lists>
            <RankedList title="Top pages" items={data.pages} />
            <RankedList title="Sources" items={data.sources} />
            <RankedList title="Countries" items={data.countries} />
            <RankedList title="Cities" items={data.cities} />
            <RankedList title="Devices" items={data.devices} />
            <RankedList title="Browsers" items={data.browsers} />
          </Lists>
        </Frame>

        <Note>
          A visit is one arrival on the site; page views count every page opened. Locations are
          approximate. No cookies or personal data are stored.
        </Note>
        <Body as="label" style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', marginTop: '1rem' }}>
          <input type="checkbox" checked={ignored} onChange={toggleIgnore} />
          Don’t count my own visits on this device
        </Body>
      </Wrap>
    </Section>
  );
};

export default Stats;
