import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  CalendarDays,
  ChevronDown,
  Clock3,
  Link2,
  LoaderCircle,
  LogOut,
  Moon,
  MousePointerClick,
  Smartphone,
  Sun,
  Tablet,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client';
import { getErrorMessage } from '../api/errors';
import type { Analytics } from '../api/types';
import Brand from '../components/Brand';
import LoadingScreen from '../components/LoadingScreen';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export default function AnalyticsPage() {
  const { id } = useParams<{ id: string }>();
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) {
      setError('This link could not be found.');
      setLoading(false);
      return undefined;
    }

    let active = true;
    setLoading(true);
    setError('');
    api
      .get<Analytics>(`/api/urls/${encodeURIComponent(id)}/analytics`)
      .then(({ data }) => {
        if (active) setAnalytics(data);
      })
      .catch((requestError: unknown) => {
        if (active) setError(getErrorMessage(requestError, 'Could not load analytics for this link.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  const deviceTotal = (analytics?.mobileClicks || 0) + (analytics?.desktopClicks || 0);
  const mobilePercent = deviceTotal
    ? Math.round(((analytics?.mobileClicks || 0) / deviceTotal) * 100)
    : 0;
  const desktopPercent = deviceTotal
    ? Math.round(((analytics?.desktopClicks || 0) / deviceTotal) * 100)
    : 0;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <Link className="brand-link" to="/dashboard" aria-label="SnapLink dashboard"><Brand /></Link>
          <div className="topbar-actions">
            <span className="user-greeting">
              <span className="avatar">{user?.name.charAt(0).toUpperCase() || 'S'}</span>
              <span>{user?.name || 'Your workspace'}</span>
            </span>
            <button className="icon-button theme-toggle" type="button" onClick={toggleTheme} aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}>
              {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
            </button>
            <button className="button button-quiet logout-button" type="button" onClick={logout}>
              <LogOut size={16} /> <span>Log out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="dashboard-main analytics-main">
        <Link className="back-link" to="/dashboard"><ArrowLeft size={16} /> Back to dashboard</Link>
        <section className="analytics-title-row">
          <div>
            <p className="eyebrow">LINK PERFORMANCE</p>
            <h1>Click analytics</h1>
            <p className="section-subtitle">A closer look at how people engage with your link.</p>
          </div>
          <span className="analytics-title-icon"><BarChart3 size={23} /></span>
        </section>

        {loading ? (
          <LoadingScreen />
        ) : error ? (
          <div className="panel analytics-error" role="alert">
            <span className="empty-icon"><BarChart3 size={21} /></span>
            <strong>Analytics unavailable</strong>
            <p>{error}</p>
            <Link className="button button-outline" to="/dashboard">Return to dashboard</Link>
          </div>
        ) : analytics ? (
          <>
            <section className="analytics-stat-grid" aria-label="Click statistics">
              <StatCard label="Total clicks" value={analytics.totalClicks} icon={<MousePointerClick size={18} />} accent="violet" />
              <StatCard label="Mobile visitors" value={analytics.mobileClicks} icon={<Smartphone size={18} />} accent="blue" />
              <StatCard label="Desktop visitors" value={analytics.desktopClicks} icon={<Users size={18} />} accent="green" />
              <StatCard label="Clicks today" value={analytics.clicksToday} icon={<CalendarDays size={18} />} accent="orange" />
              <StatCard label="Clicks yesterday" value={analytics.clicksYesterday} icon={<Clock3 size={18} />} accent="pink" />
            </section>

            <section className="panel chart-panel">
              <div className="panel-heading analytics-panel-heading">
                <div>
                  <div className="heading-with-icon">
                    <span className="panel-icon"><BarChart3 size={18} /></span>
                    <h2>Daily clicks</h2>
                  </div>
                  <p>Click activity over the last 14 days.</p>
                </div>
                <span className="chart-period"><CalendarDays size={14} /> Last 14 days <ChevronDown size={14} /></span>
              </div>
              <div className="chart-wrap">
                <ResponsiveContainer width="100%" height={280}>
                  <AreaChart data={analytics.dailyClicks} margin={{ top: 12, right: 12, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="clickFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#6558e8" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="#6558e8" stopOpacity={0.01} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="var(--border-soft)" strokeDasharray="4 5" vertical={false} />
                    <XAxis
                      dataKey="date"
                      tickFormatter={(value: string) => value.slice(5)}
                      tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      dy={8}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      width={38}
                    />
                    <Tooltip
                      labelFormatter={(value) => new Date(`${value}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                      contentStyle={{
                        background: 'var(--surface)',
                        border: '1px solid var(--border)',
                        borderRadius: 12,
                        boxShadow: 'var(--shadow-soft)',
                        color: 'var(--text)',
                      }}
                      itemStyle={{ color: 'var(--accent)' }}
                      cursor={{ stroke: 'var(--accent)', strokeDasharray: '4 4' }}
                    />
                    <Area
                      type="monotone"
                      dataKey="clicks"
                      name="Clicks"
                      stroke="#6558e8"
                      strokeWidth={2.5}
                      fill="url(#clickFill)"
                      activeDot={{ r: 5, fill: '#6558e8', stroke: 'var(--surface)', strokeWidth: 3 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="analytics-detail-grid">
              <article className="panel detail-panel">
                <div className="panel-heading">
                  <div>
                    <div className="heading-with-icon">
                      <span className="panel-icon"><Smartphone size={18} /></span>
                      <h2>Device breakdown</h2>
                    </div>
                    <p>Where your audience is browsing.</p>
                  </div>
                </div>
                <div className="device-breakdown">
                  <DeviceRow label="Mobile" value={analytics.mobileClicks} percent={mobilePercent} icon={<Smartphone size={17} />} />
                  <DeviceRow label="Desktop" value={analytics.desktopClicks} percent={desktopPercent} icon={<Users size={17} />} />
                  <div className="device-footnote">
                    <Tablet size={14} /> Mobile visitors include {analytics.tabletClicks.toLocaleString()} tablet clicks.
                  </div>
                </div>
              </article>

              <article className="panel detail-panel">
                <div className="panel-heading">
                  <div>
                    <div className="heading-with-icon">
                      <span className="panel-icon"><Users size={18} /></span>
                      <h2>Top browsers</h2>
                    </div>
                    <p>Most-used browsers for this link.</p>
                  </div>
                </div>
                <RankedList
                  empty="Browser details will appear as clicks come in."
                  rows={analytics.topBrowsers.map((row) => ({ label: row.browser, count: row.clicks }))}
                />
              </article>

              <article className="panel detail-panel">
                <div className="panel-heading">
                  <div>
                    <div className="heading-with-icon">
                      <span className="panel-icon"><Link2 size={18} /></span>
                      <h2>Top referrers</h2>
                    </div>
                    <p>Where your clicks are coming from.</p>
                  </div>
                </div>
                <RankedList
                  empty="Referral sources will appear as clicks come in."
                  rows={analytics.topReferrers.map((row) => ({ label: row.referrer, count: row.clicks }))}
                />
              </article>
            </section>
          </>
        ) : null}
      </main>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon,
  accent,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  accent: string;
}) {
  return (
    <article className="kpi-card analytics-stat-card">
      <span className={`kpi-icon kpi-${accent}`}>{icon}</span>
      <div className="kpi-copy">
        <span className="kpi-label">{label}</span>
        <strong>{value.toLocaleString()}</strong>
      </div>
    </article>
  );
}

function DeviceRow({
  label,
  value,
  percent,
  icon,
}: {
  label: string;
  value: number;
  percent: number;
  icon: React.ReactNode;
}) {
  return (
    <div className="device-row">
      <div className="device-row-heading">
        <span>{icon}{label}</span>
        <span><strong>{value.toLocaleString()}</strong> <small>{percent}%</small></span>
      </div>
      <div className="progress-track"><span style={{ width: `${percent}%` }} /></div>
    </div>
  );
}

function RankedList({
  rows,
  empty,
}: {
  rows: Array<{ label: string; count: number }>;
  empty: string;
}) {
  if (!rows.length) {
    return <p className="ranked-empty">{empty}</p>;
  }

  return (
    <ol className="ranked-list">
      {rows.map((row, index) => (
        <li key={`${row.label}-${index}`}>
          <span className="rank-number">{index + 1}</span>
          <span className="rank-label" title={row.label}>{row.label}</span>
          <strong>{row.count.toLocaleString()}</strong>
        </li>
      ))}
    </ol>
  );
}
