import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Link2, Copy, Check, ExternalLink, ArrowRight, Scissors } from 'lucide-react';
import Card from '../components/Card';
import Button from '../components/Button';
import ShareButton from '../components/ShareButton';
import ShortUrlRestrictions, { toUtcExpiration } from '../components/ShortUrlRestrictions';
import { shortUrlsApi } from '../services/api';

function isValidUrl(value) {
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export default function ShortenUrlPage() {
  const navigate = useNavigate();

  const [originalUrl, setOriginalUrl] = useState('');
  const [customAlias, setCustomAlias] = useState('');
  const [title, setTitle] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(false);
  const [restrictions, setRestrictions] = useState({
    expiresAt: '',
    passwordProtected: false,
    password: '',
    maxClicks: '',
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setCopied(false);

    if (!isValidUrl(originalUrl)) {
      setError('Please enter a valid URL starting with http:// or https://');
      return;
    }

    const trimmedAlias = customAlias.trim();
    if (trimmedAlias && !/^[a-zA-Z0-9_-]{3,30}$/.test(trimmedAlias)) {
      setError('Custom alias must be 3–30 characters using only letters, numbers, hyphens, or underscores.');
      return;
    }

    if (restrictions.expiresAt && new Date(restrictions.expiresAt).getTime() <= Date.now()) {
      setError('Expiration must be in the future.');
      return;
    }
    if (restrictions.maxClicks && (!Number.isSafeInteger(Number(restrictions.maxClicks)) || Number(restrictions.maxClicks) < 1)) {
      setError('Maximum clicks must be a positive whole number.');
      return;
    }
    if (restrictions.passwordProtected && (restrictions.password.length < 8 || new TextEncoder().encode(restrictions.password).length > 72)) {
      setError('Password must be at least 8 characters and no more than 72 UTF-8 bytes.');
      return;
    }

    setLoading(true);
    try {
      const data = await shortUrlsApi.create({
        originalUrl: originalUrl.trim(),
        customAlias: trimmedAlias,
        title: title.trim(),
        expiresAt: toUtcExpiration(restrictions.expiresAt),
        passwordProtected: restrictions.passwordProtected,
        password: restrictions.password,
        maxClicks: restrictions.maxClicks ? Number(restrictions.maxClicks) : null,
      });
      setResult(data.shortUrl);
      setOriginalUrl('');
      setCustomAlias('');
      setTitle('');
      setRestrictions({ expiresAt: '', passwordProtected: false, password: '', maxClicks: '' });
    } catch (err) {
      setError(err.message || 'Failed to shorten URL.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!result?.shortLink) return;
    try {
      await navigator.clipboard.writeText(result.shortLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setError('Could not copy to clipboard. Please copy the link manually.');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-heading">Shorten URL</h2>
          <p className="page-description">
            Convert long URLs into clean, shareable short links with optional custom aliases.
          </p>
        </div>
        <Button variant="secondary" onClick={() => navigate('/short-links')}>
          My Short Links <ArrowRight size={15} />
        </Button>
      </div>

      <div className="grid-two" style={{ alignItems: 'start' }}>
        {/* Input form */}
        <Card title="Create a Short Link" subtitle="Enter a destination URL and optionally choose a custom alias">
          {error && <div className="alert alert-error">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="short-original-url">Long Destination URL *</label>
              <input
                id="short-original-url"
                type="url"
                className="form-input"
                placeholder="https://example.com/very/long/article-path"
                value={originalUrl}
                onChange={(e) => setOriginalUrl(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="short-custom-alias">
                Custom Alias
                <span style={{ fontWeight: 400, color: 'var(--text-muted)', marginLeft: 6 }}>(optional)</span>
              </label>
              <input
                id="short-custom-alias"
                type="text"
                className="form-input"
                placeholder="e.g. react-notes"
                value={customAlias}
                onChange={(e) => setCustomAlias(e.target.value)}
              />
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                3–30 characters · letters, numbers, hyphens and underscores only
              </span>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="short-title">
                Title
                <span style={{ fontWeight: 400, color: 'var(--text-muted)', marginLeft: 6 }}>(optional)</span>
              </label>
              <input
                id="short-title"
                type="text"
                className="form-input"
                placeholder="e.g. Semester 6 React Guide"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <ShortUrlRestrictions value={restrictions} onChange={setRestrictions} />

            <button
              type="submit"
              disabled={loading}
              style={{
                width: '100%',
                padding: '11px 20px',
                fontSize: '0.925rem',
                fontWeight: 700,
                borderRadius: 'var(--radius-sm)',
                background: 'linear-gradient(135deg, #F28C38 0%, #E94B4B 100%)',
                color: '#ffffff',
                border: 'none',
                cursor: loading ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                fontFamily: 'inherit',
                opacity: loading ? 0.6 : 1,
                boxShadow: '0 4px 16px rgba(242,140,56,0.40)',
                marginTop: '4px',
              }}
            >
              <Scissors size={16} />
              {loading ? 'Shortening…' : 'Shorten URL'}
            </button>
          </form>
        </Card>

        {/* Result panel */}
        <Card title="Generated Short URL" subtitle="Share your shortened link and track clicks automatically">
          {!result ? (
            <div className="empty-state">
              <Link2 size={32} />
              <h3>Ready to shorten</h3>
              <p>Your generated short link will appear here right after creation.</p>
            </div>
          ) : (
            <div>
              <div className="alert alert-success">Short URL created and saved successfully!</div>

              <div className="shorten-result-box">
                {result.title && (
                  <div style={{ fontWeight: 600, fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                    {result.title}
                  </div>
                )}
                <div className="shorten-result-short-url">{result.shortLink}</div>
                <div className="shorten-result-original">→ {result.originalUrl}</div>
                {result.customAlias && (
                  <div style={{ marginTop: '8px' }}>
                    <span className="badge badge-cyan">Alias: {result.customAlias}</span>
                  </div>
                )}
                {result.expiresAt && (
                  <div className="shorturl-result-restriction">
                    Expires {new Date(result.expiresAt).toLocaleString()}
                  </div>
                )}
                {result.maxClicks && (
                  <div className="shorturl-result-restriction">
                    Limit: {result.totalClicks || 0} / {result.maxClicks} clicks
                  </div>
                )}
                {result.passwordProtected && (
                  <div className="shorturl-result-restriction">Password protected</div>
                )}
              </div>

              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <Button onClick={handleCopy} style={{ flex: 1 }}>
                  {copied ? <Check size={16} /> : <Copy size={16} />}
                  {copied ? 'Copied!' : 'Copy Short Link'}
                </Button>
                <a
                  href={result.shortLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary btn-md"
                >
                  <ExternalLink size={16} />
                  Open
                </a>
                <ShareButton
                  shortLink={result.shortLink}
                  title={result.title}
                  size={16}
                  className="btn btn-secondary btn-md"
                />
              </div>

              <button
                type="button"
                onClick={() => setResult(null)}
                style={{
                  marginTop: '12px',
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  fontSize: '0.8rem',
                  padding: 0,
                  fontFamily: 'inherit',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                }}
              >
                <Link2 size={12} />
                Shorten another URL
              </button>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
