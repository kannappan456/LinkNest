import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Copy,
  Check,
  ExternalLink,
  Pencil,
  Trash2,
  Link2,
  Plus,
  Pause,
  Play,
  QrCode,
  BarChart3,
  LockKeyhole,
} from 'lucide-react';
import Button from '../components/Button';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import ShareButton from '../components/ShareButton';
import ShortUrlRestrictions, {
  toLocalDateTimeValue,
  toUtcExpiration,
} from '../components/ShortUrlRestrictions';
import { shortUrlsApi } from '../services/api';

function getLinkState(item) {
  const now = Date.now();
  if (item.expiresAt && new Date(item.expiresAt).getTime() <= now) return 'Expired';
  if (Number.isFinite(item.maxClicks) && item.totalClicks >= item.maxClicks) return 'Click limit reached';
  if (!item.isActive) return 'Paused';
  if (item.expiresAt && new Date(item.expiresAt).getTime() - now <= 24 * 60 * 60 * 1000) return 'Expiring soon';
  return 'Active';
}

function initialRestrictions(item) {
  return {
    expiresAt: toLocalDateTimeValue(item.expiresAt),
    passwordProtected: Boolean(item.passwordProtected),
    password: '',
    maxClicks: item.maxClicks == null ? '' : String(item.maxClicks),
  };
}

function isValidUrl(value) {
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export default function MyShortLinksPage() {
  const navigate = useNavigate();

  const [shortUrls, setShortUrls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [copiedId, setCopiedId] = useState(null);

  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('newest');
  const [statusFilter, setStatusFilter] = useState('all');
  const lastReturnRefresh = useRef(0);

  // Edit modal state
  const [editingItem, setEditingItem] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editUrl, setEditUrl] = useState('');
  const [editActive, setEditActive] = useState(true);
  const [editRestrictions, setEditRestrictions] = useState({ expiresAt: '', passwordProtected: false, password: '', maxClicks: '' });
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete dialog state
  const [deletingItem, setDeletingItem] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const showFeedback = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 3500);
  };

  const fetchShortUrls = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await shortUrlsApi.getAll({ search, sort });
      setShortUrls(data.shortUrls || []);
    } catch (err) {
      setError(err.message || 'Failed to load short links.');
    } finally {
      setLoading(false);
    }
  }, [search, sort]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchShortUrls();
    }, 200);
    return () => clearTimeout(timer);
  }, [fetchShortUrls]);

  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (now - lastReturnRefresh.current < 750) return;
      lastReturnRefresh.current = now;
      fetchShortUrls();
    };
    window.addEventListener('focus', refreshWhenVisible);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      window.removeEventListener('focus', refreshWhenVisible);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [fetchShortUrls]);

  const handleCopy = async (item) => {
    try {
      await navigator.clipboard.writeText(item.shortLink);
      setCopiedId(item._id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setError('Failed to copy short link.');
    }
  };

  const openEditModal = (item) => {
    setError('');
    setEditingItem(item);
    setEditTitle(item.title || '');
    setEditUrl(item.originalUrl || '');
    setEditActive(Boolean(item.isActive));
    setEditRestrictions(initialRestrictions(item));
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingItem) return;
    setError('');

    if (!isValidUrl(editUrl)) {
      setError('Please enter a valid URL starting with http:// or https://');
      return;
    }
    if (editRestrictions.expiresAt && new Date(editRestrictions.expiresAt).getTime() <= Date.now()) {
      setError('Expiration must be in the future.');
      return;
    }
    if (editRestrictions.maxClicks && (!Number.isSafeInteger(Number(editRestrictions.maxClicks)) || Number(editRestrictions.maxClicks) < 1)) {
      setError('Maximum clicks must be a positive whole number.');
      return;
    }
    if (editRestrictions.password && (editRestrictions.password.length < 8 || new TextEncoder().encode(editRestrictions.password).length > 72)) {
      setError('Password must be at least 8 characters and no more than 72 UTF-8 bytes.');
      return;
    }

    setSavingEdit(true);
    try {
      await shortUrlsApi.update(editingItem._id, {
        title: editTitle.trim(),
        originalUrl: editUrl.trim(),
        isActive: editActive,
        expiresAt: toUtcExpiration(editRestrictions.expiresAt),
        passwordProtected: editRestrictions.passwordProtected,
        password: editRestrictions.password,
        maxClicks: editRestrictions.maxClicks ? Number(editRestrictions.maxClicks) : null,
      });
      setEditingItem(null);
      showFeedback('Short URL updated.');
      fetchShortUrls();
    } catch (err) {
      setError(err.message || 'Failed to update short URL.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleActive = async (item) => {
    setError('');
    try {
      await shortUrlsApi.update(item._id, { isActive: !item.isActive });
      showFeedback(item.isActive ? 'Short URL paused.' : 'Short URL resumed.');
      fetchShortUrls();
    } catch (err) {
      setError(err.message || 'Could not change short URL status.');
    }
  };

  const visibleShortUrls = shortUrls.filter((item) => {
    if (statusFilter === 'active') return getLinkState(item) === 'Active' || getLinkState(item) === 'Expiring soon';
    if (statusFilter === 'paused') return !item.isActive;
    if (statusFilter === 'expired') return getLinkState(item) === 'Expired';
    if (statusFilter === 'protected') return Boolean(item.passwordProtected);
    return true;
  });

  const handleConfirmDelete = async () => {
    if (!deletingItem) return;
    setDeleting(true);
    try {
      await shortUrlsApi.remove(deletingItem._id);
      setDeletingItem(null);
      showFeedback('Short URL deleted.');
      fetchShortUrls();
    } catch (err) {
      setError(err.message || 'Failed to delete short URL.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-heading">My Short Links</h2>
          <p className="page-description">
            Manage your shortened URLs, toggle active status, and monitor click counts.
          </p>
        </div>
        <Button onClick={() => navigate('/shorten')}>
          <Plus size={16} />
          New Short URL
        </Button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {feedback && <div className="alert alert-success">{feedback}</div>}

      <div className="toolbar">
        <div className="search-box">
          <Search size={16} className="search-box-icon" />
          <input
            type="text"
            className="form-input search-input"
            placeholder="Search by title, alias, or URL..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          className="filter-select"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          aria-label="Sort short links"
        >
          <option value="newest">Newest First</option>
          <option value="oldest">Oldest First</option>
          <option value="most_clicks">Most Clicks</option>
        </select>

        <select
          className="filter-select"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter short links by status"
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="paused">Paused</option>
          <option value="expired">Expired</option>
          <option value="protected">Password protected</option>
        </select>
      </div>

      {loading ? (
        <div className="card" style={{ textAlign: 'center', padding: '40px' }}>
          Loading short links...
        </div>
      ) : visibleShortUrls.length === 0 ? (
        <div className="empty-state">
          <Link2 size={32} />
          <h3>{shortUrls.length ? 'No links match this filter' : 'No short links found'}</h3>
          <p>
            {search
              ? 'Try a different search term.'
              : 'Create your first shortened URL to share and track clicks.'}
          </p>
          <Button onClick={() => navigate('/shorten')}>
            <Plus size={16} />
            Shorten a URL
          </Button>
        </div>
      ) : (
        <div className="links-grid">
          {visibleShortUrls.map((item) => (
            <article key={item._id} className="link-card">
              <div className="link-card-header">
                <div style={{ minWidth: 0 }}>
                  <h3 className="link-card-title">
                    {item.title || item.shortCode}
                  </h3>
                  <a
                    href={item.shortLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="link-card-url"
                  >
                    <span>{item.shortLink}</span>
                    <ExternalLink size={13} />
                  </a>
                </div>

                <span
                  className={`status-pill ${['Active', 'Expiring soon'].includes(getLinkState(item)) ? 'healthy' : 'error'}`}
                  style={{ flexShrink: 0 }}
                >
                  <span className="status-dot" />
                  {getLinkState(item)}
                </span>
              </div>

              <div
                style={{
                  fontSize: '0.82rem',
                  color: 'var(--text-secondary)',
                  wordBreak: 'break-all',
                }}
              >
                Destination: {item.originalUrl}
              </div>

              <div className="link-card-meta">
                <span className="badge badge-accent">
                  {item.totalClicks} {item.totalClicks === 1 ? 'click' : 'clicks'}
                </span>
                {item.customAlias && (
                  <span className="badge">Alias: {item.customAlias}</span>
                )}
                {item.passwordProtected && (
                  <span className="badge shorturl-password-badge"><LockKeyhole size={12} />Password protected</span>
                )}
              </div>

              {item.expiresAt && (
                <div className="shorturl-expiration-line">
                  Expires {new Date(item.expiresAt).toLocaleString()}
                </div>
              )}
              {item.maxClicks != null && (
                <div className="shorturl-click-progress">
                  <div><span>Successful clicks</span><strong>{item.totalClicks} / {item.maxClicks}</strong></div>
                  <progress max={item.maxClicks} value={Math.min(item.totalClicks, item.maxClicks)} aria-label={`${item.totalClicks} of ${item.maxClicks} clicks used`} />
                </div>
              )}

              <div className="link-card-footer">
                <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  Created {new Date(item.createdAt).toLocaleDateString()}
                </span>

                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => handleCopy(item)}
                    title="Copy short link"
                    aria-label="Copy short link"
                  >
                    {copiedId === item._id ? <Check size={15} /> : <Copy size={15} />}
                  </button>
                  <a
                    href={item.shortLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="icon-btn"
                    title="Open short link"
                    aria-label="Open short link"
                  >
                    <ExternalLink size={15} />
                  </a>
                  <ShareButton shortLink={item.shortLink} title={item.title} size={15} />
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => handleToggleActive(item)}
                    title={item.isActive ? 'Pause short link' : 'Resume short link'}
                    aria-label={item.isActive ? 'Pause short link' : 'Resume short link'}
                  >
                    {item.isActive ? <Pause size={15} /> : <Play size={15} />}
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => navigate(`/qr-studio/${item._id}`)}
                    title="Open QR Studio"
                    aria-label="Open QR Studio"
                  >
                    <QrCode size={15} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => navigate('/analytics')}
                    title="View analytics"
                    aria-label="View analytics"
                  >
                    <BarChart3 size={15} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => openEditModal(item)}
                    title="Edit short link"
                    aria-label="Edit short link"
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn danger"
                    onClick={() => setDeletingItem(item)}
                    title="Delete short link"
                    aria-label="Delete short link"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        isOpen={Boolean(editingItem)}
        title="Edit Short URL"
        onClose={() => setEditingItem(null)}
      >
        <form onSubmit={handleSaveEdit}>
          <div className="form-group">
            <label className="form-label" htmlFor="edit-short-title">
              Title
            </label>
            <input
              id="edit-short-title"
              type="text"
              className="form-input"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="edit-short-url">
              Destination URL *
            </label>
            <input
              id="edit-short-url"
              type="url"
              className="form-input"
              value={editUrl}
              onChange={(e) => setEditUrl(e.target.value)}
              required
            />
          </div>

          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '0.88rem',
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={editActive}
              onChange={(e) => setEditActive(e.target.checked)}
            />
            Short URL is active (uncheck to disable redirects)
          </label>

          <ShortUrlRestrictions
            value={editRestrictions}
            onChange={setEditRestrictions}
            existingPasswordProtected={Boolean(editingItem?.passwordProtected)}
            defaultOpen={Boolean(editingItem && (editingItem.expiresAt || editingItem.maxClicks || editingItem.passwordProtected))}
          />

          <div className="modal-actions">
            <Button variant="secondary" onClick={() => setEditingItem(null)} disabled={savingEdit}>
              Cancel
            </Button>
            <Button type="submit" disabled={savingEdit}>
              {savingEdit ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deletingItem)}
        title="Delete Short URL"
        message={`Delete "${deletingItem?.shortLink}"? Its click history will also be removed.`}
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeletingItem(null)}
      />
    </div>
  );
}
