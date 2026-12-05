import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  ExternalLink,
  Link2,
  LoaderCircle,
  LogOut,
  Moon,
  MousePointerClick,
  Plus,
  QrCode,
  Search,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { getErrorMessage } from '../api/errors';
import type { UrlRecord, UrlSummary } from '../api/types';
import Brand from '../components/Brand';
import Toast, { type ToastData } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

type LinkFilter = 'all' | 'active' | 'expired';
type CodeAvailability = 'available' | 'taken' | 'invalid' | null;

function localDateTimeValue(date: Date): string {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 16);
}

function hostname(value: string): string {
  try {
    return new URL(value).hostname;
  } catch {
    return value;
  }
}

function formatDate(value: string | null): string {
  if (!value) return '';
  return new Date(value).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function DashboardPage() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [summary, setSummary] = useState<UrlSummary | null>(null);
  const [urls, setUrls] = useState<UrlRecord[]>([]);
  const [loadingUrls, setLoadingUrls] = useState(true);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<LinkFilter>('all');
  const [originalUrl, setOriginalUrl] = useState('');
  const [title, setTitle] = useState('');
  const [customCode, setCustomCode] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [checkingCode, setCheckingCode] = useState(false);
  const [codeAvailability, setCodeAvailability] = useState<CodeAvailability>(null);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<ToastData | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [qrUrl, setQrUrl] = useState<UrlRecord | null>(null);

  const dismissToast = useCallback(() => setToast(null), []);

  const loadSummary = useCallback(async () => {
    const { data } = await api.get<UrlSummary>('/api/urls/summary');
    setSummary(data);
  }, []);

  const loadUrls = useCallback(async (search: string, signal?: AbortSignal) => {
    const { data } = await api.get<UrlRecord[]>('/api/urls', {
      params: search.trim() ? { search: search.trim() } : undefined,
      signal,
    });
    setUrls(data);
    setLoadingUrls(false);
  }, []);

  useEffect(() => {
    loadSummary().catch((error: unknown) => {
      setToast({ message: getErrorMessage(error, 'Could not load your link summary.'), tone: 'error' });
    });
  }, [loadSummary]);

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      setLoadingUrls(true);
      loadUrls(query, controller.signal).catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setLoadingUrls(false);
          setToast({ message: getErrorMessage(error, 'Could not load your links.'), tone: 'error' });
        }
      });
    }, 250);
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [loadUrls, query]);

  useEffect(() => {
    const value = customCode.trim();
    if (!value) {
      setCodeAvailability(null);
      setCheckingCode(false);
      return undefined;
    }

    if (!/^[a-zA-Z0-9_-]{3,30}$/.test(value)) {
      setCodeAvailability('invalid');
      setCheckingCode(false);
      return undefined;
    }

    let active = true;
    setCheckingCode(true);
    setCodeAvailability(null);
    const timeout = window.setTimeout(() => {
      api
        .get<{ available: boolean }>(`/api/urls/check/${encodeURIComponent(value)}`)
        .then(({ data }) => {
          if (active) setCodeAvailability(data.available ? 'available' : 'taken');
        })
        .catch((error: unknown) => {
          if (active) {
            setCodeAvailability(null);
            setToast({ message: getErrorMessage(error, 'Could not check this short code.'), tone: 'error' });
          }
        })
        .finally(() => {
          if (active) setCheckingCode(false);
        });
    }, 450);

    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, [customCode]);

  const visibleUrls = useMemo(() => {
    if (filter === 'active') return urls.filter((url) => !url.isExpired);
    if (filter === 'expired') return urls.filter((url) => url.isExpired);
    return urls;
  }, [filter, urls]);

  async function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedUrl = originalUrl.trim();
    if (!/^https?:\/\//i.test(trimmedUrl)) {
      setToast({ message: 'Enter a URL that starts with http:// or https://.', tone: 'error' });
      return;
    }
    if (customCode.trim() && codeAvailability !== 'available') {
      setToast({ message: 'Choose a valid, available custom short code.', tone: 'error' });
      return;
    }
    if (expiresAt && new Date(expiresAt).getTime() <= Date.now()) {
      setToast({ message: 'Choose an expiration date in the future.', tone: 'error' });
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await api.post<UrlRecord>('/api/urls/shorten', {
        originalUrl: trimmedUrl,
        title: title.trim() || undefined,
        customCode: customCode.trim() || undefined,
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : undefined,
      });
      setToast({ message: 'Your short link is ready.' });
      setOriginalUrl('');
      setTitle('');
      setCustomCode('');
      setExpiresAt('');
      setCodeAvailability(null);
      setUrls((current) => [data, ...current.filter((url) => url._id !== data._id)]);
      loadSummary().catch((error: unknown) => {
        setToast({ message: getErrorMessage(error, 'Link created, but summary could not refresh.'), tone: 'error' });
      });
      loadUrls(query).catch((error: unknown) => {
        setToast({ message: getErrorMessage(error, 'Link created, but the list could not refresh.'), tone: 'error' });
      });
    } catch (error) {
      setToast({ message: getErrorMessage(error, 'Could not create this short link.'), tone: 'error' });
    } finally {
      setSubmitting(false);
    }
  }

  async function copyUrl(url: UrlRecord) {
    try {
      await navigator.clipboard.writeText(url.shortUrl);
      setCopiedId(url._id);
      setToast({ message: 'Short link copied to clipboard.' });
      window.setTimeout(() => setCopiedId((current) => (current === url._id ? null : current)), 1800);
    } catch {
      setToast({ message: 'Could not copy the link. Please copy it manually.', tone: 'error' });
    }
  }

  async function deleteUrl(url: UrlRecord) {
    const label = url.title || url.shortCode;
    if (!window.confirm(`Delete "${label}"? Its click analytics will also be removed.`)) return;

    try {
      await api.delete(`/api/urls/${url._id}`);
      setUrls((current) => current.filter((entry) => entry._id !== url._id));
      setToast({ message: 'Short link deleted.' });
      loadSummary().catch((error: unknown) => {
        setToast({ message: getErrorMessage(error, 'Link deleted, but summary could not refresh.'), tone: 'error' });
      });
    } catch (error) {
      setToast({ message: getErrorMessage(error, 'Could not delete this short link.'), tone: 'error' });
    }
  }

  const tabs: Array<{ value: LinkFilter; label: string; count?: number }> = [
    { value: 'all', label: 'All', count: summary?.totalLinks },
    { value: 'active', label: 'Active', count: summary?.activeLinks },
    { value: 'expired', label: 'Expired', count: summary?.expiredLinks },
  ];

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <Link className="brand-link" to="/dashboard" aria-label="SnapLink dashboard">
            <Brand />
          </Link>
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

      <main className="dashboard-main">
        <section className="welcome-row">
          <div>
            <p className="eyebrow">YOUR WORKSPACE</p>
            <h1>Good links, good things.</h1>
            <p className="section-subtitle">Create, manage, and measure every link from one place.</p>
          </div>
          <div className="welcome-mark"><Link2 size={26} /></div>
        </section>

        <section className="kpi-grid" aria-label="Link performance summary">
          <KpiCard label="Total links" value={summary?.totalLinks} icon={<Link2 size={18} />} accent="violet" />
          <KpiCard
            label="Active links"
            value={summary?.activeLinks}
            note={summary ? `${summary.expiredLinks} expired` : undefined}
            icon={<CheckCircle2 size={18} />}
            accent="green"
          />
          <KpiCard label="Total clicks" value={summary?.totalClicks} icon={<MousePointerClick size={18} />} accent="blue" />
          <KpiCard label="Clicks today" value={summary?.clicksToday} icon={<ArrowUpRight size={18} />} accent="orange" />
        </section>

        <section className="panel create-panel">
          <div className="panel-heading">
            <div>
              <div className="heading-with-icon">
                <span className="panel-icon"><Plus size={19} /></span>
                <h2>Create a short link</h2>
              </div>
              <p>Make every link easier to share and track.</p>
            </div>
            <span className="secure-label"><Check size={14} /> Private to your account</span>
          </div>
          <form className="create-form" onSubmit={handleCreate}>
            <label className="field field-wide">
              <span>Destination URL <b aria-hidden="true">*</b></span>
              <input
                type="url"
                placeholder="https://example.com/your/long-link"
                value={originalUrl}
                onChange={(event) => setOriginalUrl(event.target.value)}
                required
              />
            </label>
            <div className="create-options">
              <label className="field">
                <span>Link title <small>Optional</small></span>
                <input
                  type="text"
                  placeholder="e.g. Summer campaign"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  maxLength={120}
                />
              </label>
              <label className="field custom-code-field">
                <span>Custom back-half <small>Optional</small></span>
                <span className="code-input-wrap">
                  <span className="code-prefix">…/</span>
                  <input
                    type="text"
                    placeholder="myportfolio"
                    value={customCode}
                    onChange={(event) => setCustomCode(event.target.value)}
                    maxLength={30}
                    autoCapitalize="off"
                    autoCorrect="off"
                    spellCheck={false}
                  />
                </span>
                {checkingCode && <small className="availability checking"><LoaderCircle size={13} className="spin" /> Checking availability…</small>}
                {!checkingCode && codeAvailability === 'available' && <small className="availability available"><CheckCircle2 size={13} /> Available</small>}
                {!checkingCode && codeAvailability === 'taken' && <small className="availability taken"><X size={13} /> Already taken</small>}
                {!checkingCode && codeAvailability === 'invalid' && <small className="availability taken">Use 3–30 letters, numbers, hyphens, or underscores.</small>}
              </label>
              <label className="field">
                <span>Expiration date <small>Optional</small></span>
                <input
                  type="datetime-local"
                  min={localDateTimeValue(new Date())}
                  value={expiresAt}
                  onChange={(event) => setExpiresAt(event.target.value)}
                />
              </label>
            </div>
            <div className="create-submit-row">
              <span className="form-hint">Your short link and QR code are generated instantly.</span>
              <button className="button button-primary" type="submit" disabled={submitting || checkingCode}>
                {submitting ? <LoaderCircle size={17} className="spin" /> : <Link2 size={17} />}
                {submitting ? 'Creating link…' : 'Create short link'}
              </button>
            </div>
          </form>
        </section>

        <section className="links-section">
          <div className="links-heading">
            <div>
              <h2>Your links</h2>
              <p className="section-subtitle">A clear view of everything you’ve shared.</p>
            </div>
            <span className="link-count">{summary?.totalLinks ?? urls.length} links</span>
          </div>

          <div className="links-toolbar">
            <div className="search-box">
              <Search size={18} />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search links, titles, or URLs"
                aria-label="Search your links"
              />
              {query && (
                <button className="icon-button search-clear" type="button" onClick={() => setQuery('')} aria-label="Clear search">
                  <X size={15} />
                </button>
              )}
            </div>
            <div className="filter-tabs" role="tablist" aria-label="Filter links">
              {tabs.map((tab) => (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={filter === tab.value}
                  className={filter === tab.value ? 'filter-tab is-selected' : 'filter-tab'}
                  onClick={() => setFilter(tab.value)}
                >
                  {tab.label}
                  {typeof tab.count === 'number' && <span>{tab.count}</span>}
                </button>
              ))}
            </div>
          </div>

          <div className="url-list">
            {loadingUrls ? (
              <div className="empty-state"><LoaderCircle size={23} className="spin" /><span>Loading your links…</span></div>
            ) : visibleUrls.length === 0 ? (
              <div className="empty-state">
                <span className="empty-icon"><Link2 size={22} /></span>
                <strong>{query || filter !== 'all' ? 'No matching links' : 'Your first link starts here'}</strong>
                <span>{query || filter !== 'all' ? 'Try another search or filter.' : 'Create a short link above and it will appear here.'}</span>
              </div>
            ) : (
              visibleUrls.map((url) => (
                <article className="url-card" key={url._id}>
                  <div className="url-card-main">
                    <div className="url-card-title-row">
                      <h3 title={url.title || url.shortCode}>{url.title || hostname(url.originalUrl)}</h3>
                      <span className={url.isExpired ? 'status-badge status-expired' : 'status-badge status-active'}>
                        <span className="status-dot" /> {url.isExpired ? 'Expired' : 'Active'}
                      </span>
                    </div>
                    <a className="short-url-link" href={url.shortUrl} target="_blank" rel="noreferrer">
                      {url.shortUrl} <ExternalLink size={13} />
                    </a>
                    <a className="destination-url" href={url.originalUrl} target="_blank" rel="noreferrer" title={url.originalUrl}>
                      {url.originalUrl}
                    </a>
                    <div className="url-meta">
                      <span className="clicks-pill"><MousePointerClick size={14} /> {url.totalClicks.toLocaleString()} clicks</span>
                      {url.expiresAt && (
                        <span className="expiry-meta"><Clock3 size={13} /> {url.isExpired ? 'Expired' : 'Expires'} {formatDate(url.expiresAt)}</span>
                      )}
                      <span>Created {formatDate(url.createdAt)}</span>
                    </div>
                  </div>
                  <div className="url-actions">
                    <button className="button button-outline small-action" type="button" onClick={() => copyUrl(url)}>
                      {copiedId === url._id ? <Check size={15} /> : <Copy size={15} />}
                      {copiedId === url._id ? 'Copied!' : 'Copy'}
                    </button>
                    <button className="icon-button url-icon-action" type="button" onClick={() => setQrUrl(url)} aria-label={`Show QR code for ${url.shortCode}`} title="QR code">
                      <QrCode size={17} />
                    </button>
                    <Link className="icon-button url-icon-action" to={`/analytics/${url._id}`} aria-label={`Analytics for ${url.shortCode}`} title="Analytics">
                      <BarChart3 size={17} />
                    </Link>
                    <button className="icon-button url-icon-action delete-action" type="button" onClick={() => deleteUrl(url)} aria-label={`Delete ${url.shortCode}`} title="Delete link">
                      <Trash2 size={17} />
                    </button>
                  </div>
                </article>
              ))
            )}
          </div>
        </section>
      </main>

      <Toast toast={toast} onClose={dismissToast} />
      {qrUrl && <QrModal url={qrUrl} onClose={() => setQrUrl(null)} />}
    </div>
  );
}

function KpiCard({
  label,
  value,
  note,
  icon,
  accent,
}: {
  label: string;
  value: number | undefined;
  note?: string;
  icon: React.ReactNode;
  accent: string;
}) {
  return (
    <article className="kpi-card">
      <span className={`kpi-icon kpi-${accent}`}>{icon}</span>
      <div className="kpi-copy">
        <span className="kpi-label">{label}</span>
        <strong>{typeof value === 'number' ? value.toLocaleString() : '—'}</strong>
        {note && <span className="kpi-note">{note}</span>}
      </div>
    </article>
  );
}

function QrModal({ url, onClose }: { url: UrlRecord; onClose: () => void }) {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="qr-modal" role="dialog" aria-modal="true" aria-labelledby="qr-title">
        <button className="icon-button modal-close" type="button" onClick={onClose} aria-label="Close QR code dialog">
          <X size={19} />
        </button>
        <div className="qr-heading-icon"><QrCode size={21} /></div>
        <p className="eyebrow">SCAN TO VISIT</p>
        <h2 id="qr-title">Your QR code</h2>
        <p className="qr-modal-description">Anyone can scan this code to open your short link.</p>
        <div className="qr-image-frame">
          <img src={url.qrCode} alt={`QR code for ${url.shortUrl}`} />
        </div>
        <a className="qr-short-url" href={url.shortUrl} target="_blank" rel="noreferrer">
          {url.shortUrl}
        </a>
        <a className="button button-primary qr-download" href={url.qrCode} download={`${url.shortCode}-qr.png`}>
          <QrCode size={17} /> Download QR (PNG)
        </a>
      </section>
    </div>
  );
}
