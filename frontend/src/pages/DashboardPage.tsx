import { useEffect, useState } from 'react';
import { PackagePlus } from 'lucide-react';
import type { Brand } from '../api/auth';
import { CounterError, getIntakeAnalytics } from '../api/counter';
import type { IntakeDay } from '../api/counter';
import { counterRoutes } from '../navigation/counter-navigation';

type Props = { brand: Brand; canUseCounter: boolean; onSessionExpired: () => void };
type RequestState =
  | { status: 'loading' }
  | { status: 'ready'; days: IntakeDay[] }
  | { status: 'error'; message: string };

const ranges = [7, 30] as const;
const numberFormat = new Intl.NumberFormat('en-PH');
const dateFormat = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', timeZone: 'UTC' });

function labelForDate(date: string) {
  return dateFormat.format(new Date(date));
}

function total(day: IntakeDay) {
  return day.chargeable + day.underWarranty;
}

function IntakeTrend({ days }: { days: IntakeDay[] }) {
  const peak = Math.max(0, ...days.map(total));
  if (!peak) return <p className="analytics-empty">No units were received in this period.</p>;

  const step = Math.ceil(peak / 4);
  const maximum = step * 4;
  const labelIndices = new Set([0, Math.floor((days.length - 1) / 2), days.length - 1]);

  return (
    <>
      <div className="analytics-chart" aria-hidden="true">
        <div className="analytics-axis">
          {[maximum, step * 3, step * 2, step, 0].map((value) => <span key={value}>{numberFormat.format(value)}</span>)}
        </div>
        <div className="analytics-bars" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
          {days.map((day) => (
            <div key={day.date} className="analytics-bar-slot" title={labelForDate(day.date) + ' · ' + numberFormat.format(total(day))}>
              <div className="analytics-bar" style={{ height: `${100 * total(day) / maximum}%` }} />
            </div>
          ))}
        </div>
        <div className="analytics-dates">
          {days.filter((_, index) => labelIndices.has(index)).map((day) => <span key={day.date}>{labelForDate(day.date)}</span>)}
        </div>
      </div>
      <details className="analytics-daily-data">
        <summary>Daily counts</summary>
        <table>
          <caption className="visually-hidden">Incoming units by day and warranty</caption>
          <thead><tr><th scope="col">Date</th><th scope="col">Units</th><th scope="col">Under warranty</th><th scope="col">Chargeable</th></tr></thead>
          <tbody>
            {days.map((day) => (
              <tr key={day.date}>
                <th scope="row"><time dateTime={day.date}>{labelForDate(day.date)}</time></th>
                <td>{numberFormat.format(total(day))}</td>
                <td>{numberFormat.format(day.underWarranty)}</td>
                <td>{numberFormat.format(day.chargeable)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}

function BrandIntakeAnalytics({ brand, onSessionExpired }: Pick<Props, 'brand' | 'onSessionExpired'>) {
  const [state, setState] = useState<RequestState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [range, setRange] = useState<(typeof ranges)[number]>(7);

  useEffect(() => {
    const request = new AbortController();
    getIntakeAnalytics(request.signal).then((data) => {
      if (request.signal.aborted) return;
      if (data.brand !== brand) {
        setState({ status: 'error', message: 'Your brand selection changed. Select your brand again.' });
        return;
      }
      setState({ status: 'ready', days: data.days });
    }).catch((error: unknown) => {
      if (request.signal.aborted) return;
      if (error instanceof CounterError && error.status === 401) {
        onSessionExpired();
        return;
      }
      setState({ status: 'error', message: 'Could not load intake analytics.' });
    });
    return () => request.abort();
  }, [attempt, brand, onSessionExpired]);

  if (state.status === 'loading') return <p className="analytics-feedback" role="status">Loading intake analytics…</p>;

  if (state.status === 'error') {
    return (
      <div className="analytics-feedback">
        <p role="alert">{state.message}</p>
        <button type="button" className="secondary-button" onClick={() => {
          setState({ status: 'loading' });
          setAttempt((previous) => previous + 1);
        }}>Try again</button>
      </div>
    );
  }

  const days = state.days.slice(-range);
  const count = days.reduce((sum, day) => sum + total(day), 0);
  const warranty = days.reduce((sum, day) => sum + day.underWarranty, 0);
  const warrantyShare = count ? Math.round(100 * warranty / count) : 0;
  const metrics = [
    { label: 'Received today', value: state.days.slice(-1).reduce((sum, day) => sum + total(day), 0) },
    { label: 'Last 7 days', value: state.days.slice(-7).reduce((sum, day) => sum + total(day), 0) },
    { label: 'Last 30 days', value: state.days.reduce((sum, day) => sum + total(day), 0) },
  ];
  const breakdown = [
    { label: 'Under warranty', value: warranty, share: warrantyShare },
    { label: 'Chargeable', value: count - warranty, share: count ? 100 - warrantyShare : 0 },
  ];

  return (
    <>
      <dl className="analytics-metrics" aria-label="Incoming unit totals">
        {metrics.map(({ label, value }) => (
          <div className="analytics-metric" key={label}>
            <dt>{label}</dt>
            <dd>{numberFormat.format(value)}</dd>
          </div>
        ))}
      </dl>
      <div className="analytics-controls">
        <p>Dates in Philippine time</p>
        <div className="analytics-range" role="group" aria-label="Intake chart period">
          {ranges.map((period) => (
            <button key={period} type="button" aria-pressed={period === range} onClick={() => setRange(period)}>
              {period} days
            </button>
          ))}
        </div>
      </div>
      <div className="analytics-panels">
        <section className="analytics-panel" aria-labelledby="analytics-trend-heading">
          <h3 id="analytics-trend-heading">Daily intake</h3>
          <IntakeTrend days={days} />
        </section>
        <section className="analytics-panel" aria-labelledby="analytics-warranty-heading">
          <h3 id="analytics-warranty-heading">Warranty breakdown</h3>
          <dl className="analytics-warranty">
            {breakdown.map(({ label, value, share }) => (
              <div className="analytics-warranty-row" key={label}>
                <dt>{label}</dt>
                <dd>{numberFormat.format(value)}{count > 0 && <span> · {share}%</span>}</dd>
                <div className="analytics-warranty-track" aria-hidden="true"><div style={{ width: `${share}%` }} /></div>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </>
  );
}

export function DashboardPage({ brand, canUseCounter, onSessionExpired }: Props) {
  if (!canUseCounter) return <p className="dashboard-access">Your account does not have Counter access.</p>;

  return (
    <section className="dashboard-analytics" aria-labelledby="dashboard-analytics-heading">
      <div className="dashboard-section-heading">
        <h2 id="dashboard-analytics-heading">Incoming units</h2>
        <a className="secondary-button dashboard-new-unit" href={counterRoutes.newUnit.href}>
          <PackagePlus size={17} aria-hidden="true" />{counterRoutes.newUnit.name}
        </a>
      </div>
      <BrandIntakeAnalytics key={brand} brand={brand} onSessionExpired={onSessionExpired} />
    </section>
  );
}
