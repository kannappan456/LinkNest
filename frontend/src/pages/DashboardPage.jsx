import { useState, useEffect } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import {
  Bookmark,
  FolderKanban,
  Link2,
  MousePointerClick,
  RefreshCw,
  ArrowRight,
  ExternalLink,
  Wifi,
  WifiOff,
  Database,
  Server,
} from 'lucide-react';
import StatCard from '../components/StatCard';
import Card from '../components/Card';
import Button from '../components/Button';
import { useAuth } from '../hooks/useAuth';
import { linksApi, collectionsApi, analyticsApi } from '../services/api';

export default function DashboardPage() {
  const navigate = useNavigate();
  const { health, loading: healthLoading, error: healthError, refresh } = useOutletContext();
  const { user, isAuthenticated } = useAuth();

  const [stats, setStats] = useState({
    totalLinks: 0,
    totalCollections: 0,
    totalFavourites: 0,
    totalShortUrls: 0,
    totalClicks: 0,
  });
  const [recentLinks, setRecentLinks] = useState([]);
  const [topShortUrls, setTopShortUrls] = useState([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState('');

  useEffect(() => {
    if (!isAuthenticated) {
      setStats({ totalLinks: 0, totalCollections: 0, totalFavourites: 0, totalShortUrls: 0, totalClicks: 0 });
      setRecentLinks([]);
      setTopShortUrls([]);
      setDataError('');
      return;
    }

    let cancelled = false;
    const load = async () => {
      setDataLoading(true);
      setDataError('');
      try {
        const [linksRes, collectionsRes, analyticsRes] = await Promise.all([
          linksApi.getAll({ sort: 'newest' }),
          collectionsApi.getAll(),
          analyticsApi.getSummary(),
        ]);
        if (cancelled) return;

        const allLinks = linksRes.links || [];
        const allCollections = collectionsRes.collections || [];
        const summary = analyticsRes.summary || {};

        setStats({
          totalLinks: allLinks.length,
          totalCollections: allCollections.length,
          totalFavourites: allLinks.filter((l) => l.isFavourite).length,
          totalShortUrls: summary.totalShortUrls || 0,
          totalClicks: summary.totalClicks || 0,
        });
        setRecentLinks(allLinks.slice(0, 5));
        setTopShortUrls((analyticsRes.mostClickedUrls || []).slice(0, 5));
      } catch (err) {
        if (!cancelled) setDataError(err.message || 'Unable to load dashboard statistics.');
      } finally {
        if (!cancelled) setDataLoading(false);
      }
    };

    load();
    return () => { cancelled = true; };
  }, [isAuthenticated]);

  const dbStatus = healthLoading
    ? 'Checking…'
    : healthError
    ? 'Unreachable'
    : health?.database?.status || 'Unknown';

  /* Accent colours for the 4 stat cards */
  const statColors = [
    { bg: '#FFF4EC', iconBg: 'linear-gradient(135deg,#F28C38,#E07820)', shadow: 'rgba(242,140,56,0.30)' },
    { bg: '#FFF0F0', iconBg: 'linear-gradient(135deg,#E94B4B,#D03535)', shadow: 'rgba(233,75,75,0.28)' },
    { bg: '#FFFBEC', iconBg: 'linear-gradient(135deg,#F6BE45,#E0A820)', shadow: 'rgba(246,190,69,0.35)' },
    { bg: '#FFF4EC', iconBg: 'linear-gradient(135deg,#F28C38,#E94B4B)', shadow: 'rgba(242,140,56,0.30)' },
  ];

  return (
    <div>
      {/* Page header */}
      <div className="page-header">
        <div>
          <h2 className="page-heading">
            {isAuthenticated ? `Welcome back, ${user.name} 👋` : 'Welcome to LinkNest'}
          </h2>
          <p className="page-description">
            Your unified workspace for bookmark management and URL shortening.
          </p>
        </div>
        <Button variant="secondary" onClick={refresh} disabled={healthLoading}>
          <RefreshCw size={15} />
          {healthLoading ? 'Checking…' : 'Refresh Health'}
        </Button>
      </div>

      {/* Auth notice */}
      {!isAuthenticated && (
        <div
          className="notice-box"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
            flexWrap: 'wrap',
            borderRadius: 'var(--radius-md)',
          }}
        >
          <span>Sign in or create an account to save links, shorten URLs and view live analytics.</span>
          <div style={{ display: 'flex', gap: '8px' }}>
            <Button variant="secondary" size="sm" onClick={() => navigate('/login')}>Sign In</Button>
            <Button size="sm" onClick={() => navigate('/register')}>Register</Button>
          </div>
        </div>
      )}

      {dataError && <div className="alert alert-error">{dataError}</div>}

      {/* Stats */}
      <div className="stats-grid">
        {[
          { label: 'Saved Links',    value: stats.totalLinks,    hint: `${stats.totalFavourites} favourited`, icon: Bookmark },
          { label: 'Collections',    value: stats.totalCollections, hint: 'Organised folders', icon: FolderKanban },
          { label: 'Shortened URLs', value: stats.totalShortUrls,   hint: 'Active & tracked',  icon: Link2 },
          { label: 'Total Clicks',   value: stats.totalClicks,      hint: 'Across all links',  icon: MousePointerClick },
        ].map(({ label, value, hint, icon: Icon }, i) => (
          <div
            key={label}
            className="stat-card"
            style={{ background: statColors[i].bg, borderColor: 'rgba(0,0,0,0.06)' }}
          >
            <div className="stat-card-top">
              <span className="stat-label">{label}</span>
              <div
                className="stat-icon"
                style={{ background: statColors[i].iconBg, boxShadow: `0 3px 10px ${statColors[i].shadow}` }}
              >
                <Icon size={18} />
              </div>
            </div>
            <div className="stat-value">
              {dataLoading ? '…' : (isAuthenticated ? value : '—')}
            </div>
            <div className="stat-hint">{isAuthenticated ? hint : 'Sign in to view'}</div>
          </div>
        ))}
      </div>

      {/* Content grid */}
      <div className="grid-two">
        <Card
          title="Recent Saved Links"
          subtitle="Your latest bookmarks"
          action={
            isAuthenticated && (
              <Button variant="secondary" size="sm" onClick={() => navigate('/links')}>
                View All <ArrowRight size={13} />
              </Button>
            )
          }
        >
          {!isAuthenticated ? (
            <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--text-muted)' }}>
              Sign in to see your recently saved links here.
            </p>
          ) : dataLoading ? (
            <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--text-muted)' }}>Loading…</p>
          ) : recentLinks.length === 0 ? (
            <div style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
              No links saved yet.{' '}
              <button
                type="button"
                onClick={() => navigate('/links')}
                style={{ background: 'none', border: 'none', color: 'var(--orange)', cursor: 'pointer', padding: 0, fontWeight: 600, fontFamily: 'inherit', fontSize: 'inherit' }}
              >
                Add your first link
              </button>
            </div>
          ) : (
            <ul className="info-list">
              {recentLinks.map((link) => (
                <li key={link._id} className="info-row">
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--text-primary)', fontSize: '0.875rem' }}>
                      {link.title}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                      {link.category}{link.collectionId?.name ? ` · ${link.collectionId.name}` : ''}
                    </div>
                  </div>
                  <a href={link.originalUrl} target="_blank" rel="noopener noreferrer" className="icon-btn" title="Open link">
                    <ExternalLink size={13} />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card
          title="Most-Clicked Short Links"
          subtitle="Top performing shortened URLs"
          action={
            isAuthenticated && (
              <Button variant="secondary" size="sm" onClick={() => navigate('/analytics')}>
                Analytics <ArrowRight size={13} />
              </Button>
            )
          }
        >
          {!isAuthenticated ? (
            <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--text-muted)' }}>
              Sign in to see your most-clicked short links here.
            </p>
          ) : dataLoading ? (
            <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--text-muted)' }}>Loading…</p>
          ) : topShortUrls.length === 0 ? (
            <div style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
              No short URLs yet.{' '}
              <button
                type="button"
                onClick={() => navigate('/shorten')}
                style={{ background: 'none', border: 'none', color: 'var(--orange)', cursor: 'pointer', padding: 0, fontWeight: 600, fontFamily: 'inherit', fontSize: 'inherit' }}
              >
                Shorten a URL
              </button>
            </div>
          ) : (
            <ul className="info-list">
              {topShortUrls.map((item) => (
                <li key={item._id} className="info-row">
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.875rem', color: 'var(--text-primary)' }}>{item.title || item.shortCode}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--orange)', marginTop: '2px' }}>{item.shortLink}</div>
                  </div>
                  <span className="badge badge-accent">
                    {item.totalClicks} {item.totalClicks === 1 ? 'click' : 'clicks'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* System status */}
      <div style={{ marginTop: '20px' }}>
        <Card title="System Status" subtitle="Live API and MongoDB connection health">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
            {[
              {
                label: 'Backend API',
                value: healthLoading ? 'Checking…' : healthError ? 'Offline' : health?.status || 'Online',
                icon: healthError ? WifiOff : Wifi,
                ok: !healthError && !healthLoading,
              },
              {
                label: 'MongoDB',
                value: dbStatus,
                icon: Database,
                ok: dbStatus === 'connected',
              },
              {
                label: 'Service',
                value: healthLoading ? '…' : health?.service || 'LinkNest API',
                icon: Server,
                ok: true,
              },
              {
                label: 'Database Name',
                value: health?.database?.name || (healthError ? 'Unavailable' : '—'),
                icon: Database,
                ok: true,
              },
            ].map(({ label, value, icon: Icon, ok }) => (
              <div
                key={label}
                style={{
                  padding: '14px 16px',
                  borderRadius: 'var(--radius-sm)',
                  background: '#FAFAFA',
                  border: '1px solid var(--border-color)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                }}
              >
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 8,
                    background: ok ? 'rgba(242,140,56,0.10)' : 'var(--danger-bg)',
                    border: `1px solid ${ok ? 'rgba(242,140,56,0.25)' : 'var(--danger-border)'}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    color: ok ? 'var(--orange)' : 'var(--danger-text)',
                  }}
                >
                  <Icon size={16} />
                </div>
                <div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</div>
                  <div style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-primary)', marginTop: '2px' }}>{value}</div>
                </div>
              </div>
            ))}
          </div>
          {healthError && (
            <p style={{ marginTop: '12px', fontSize: '0.84rem', color: 'var(--danger-text)', margin: '12px 0 0' }}>{healthError}</p>
          )}
        </Card>
      </div>
    </div>
  );
}
