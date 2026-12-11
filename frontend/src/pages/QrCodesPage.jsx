import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Palette,
  QrCode,
} from 'lucide-react';
import Button from '../components/Button';
import { shortUrlsApi } from '../services/api';
import {
  downloadQrPng,
  downloadQrSvg,
  getQrPayload,
} from '../utils/qrCode';

const DEFAULT_QR_STYLE = {
  foreground: '#F28C38',
  background: '#FFFFFF',
  style: 'square',
};

export default function QrCodesPage() {
  const navigate = useNavigate();
  const [shortUrls, setShortUrls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [copiedId, setCopiedId] = useState('');
  const [downloading, setDownloading] = useState('');

  const loadShortUrls = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await shortUrlsApi.getAll({ sort: 'newest' });
      setShortUrls(response.shortUrls || []);
    } catch (requestError) {
      setError(requestError.message || 'Could not load your short URLs.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadShortUrls();
  }, [loadShortUrls]);

  const copyShortUrl = async (item) => {
    try {
      await navigator.clipboard.writeText(item.shortLink);
      setCopiedId(item._id);
      setFeedback('Short URL copied.');
      window.setTimeout(() => setCopiedId(''), 1800);
      window.setTimeout(() => setFeedback(''), 2500);
    } catch {
      setError('Could not copy the short URL.');
    }
  };

  const download = async (item, format) => {
    setDownloading(`${item._id}-${format}`);
    setError('');
    try {
      const payload = getQrPayload(item.shortLink);
      const filename = item.title || item.shortCode;
      if (format === 'png') {
        await downloadQrPng(payload, DEFAULT_QR_STYLE, filename);
      } else {
        downloadQrSvg(payload, DEFAULT_QR_STYLE, filename);
      }
      setFeedback(`${format.toUpperCase()} QR downloaded.`);
      window.setTimeout(() => setFeedback(''), 2500);
    } catch (downloadError) {
      setError(downloadError.message || `Could not create the ${format.toUpperCase()} file.`);
    } finally {
      setDownloading('');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-heading">QR Codes</h2>
          <p className="page-description">Create branded, trackable QR codes for your short URLs.</p>
        </div>
        <Button onClick={() => navigate('/shorten')}>
          <QrCode size={16} />
          Create a short URL
        </Button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {feedback && <div className="alert alert-success">{feedback}</div>}

      {loading ? (
        <div className="card qr-state" role="status">Loading your short URLs…</div>
      ) : shortUrls.length === 0 ? (
        <div className="empty-state">
          <QrCode size={34} />
          <h3>No short URLs yet</h3>
          <p>Create a short URL first, then build its QR code here.</p>
          <Button onClick={() => navigate('/shorten')}>Shorten a URL</Button>
        </div>
      ) : (
        <div className="qr-link-list">
          {shortUrls.map((item) => (
            <article className="qr-link-row" key={item._id}>
              <div className="qr-row-mark" aria-hidden="true"><QrCode size={23} /></div>
              <div className="qr-link-copy">
                <h3>{item.title || item.shortCode}</h3>
                <a href={item.shortLink} target="_blank" rel="noopener noreferrer" className="qr-short-link">
                  {item.shortLink}<ExternalLink size={13} />
                </a>
                <p title={item.originalUrl}>{item.originalUrl}</p>
              </div>
              <span className={`status-pill ${item.isActive ? 'healthy' : 'error'}`}>
                <span className="status-dot" />{item.isActive ? 'Active' : 'Inactive'}
              </span>
              <div className="qr-row-actions">
                <Button size="sm" onClick={() => navigate(`/qr-studio/${item._id}`)}>
                  <Palette size={15} />
                  Open QR Studio
                </Button>
                <button
                  type="button"
                  className="icon-btn"
                  title="Customize QR code"
                  aria-label={`Customize QR code for ${item.title || item.shortCode}`}
                  onClick={() => navigate(`/qr-studio/${item._id}`)}
                >
                  <Palette size={15} />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  title="Download PNG"
                  aria-label={`Download PNG QR code for ${item.title || item.shortCode}`}
                  disabled={Boolean(downloading)}
                  onClick={() => download(item, 'png')}
                >
                  {downloading === `${item._id}-png` ? <span className="qr-mini-spinner" /> : <Download size={15} />}
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  title="Download SVG"
                  aria-label={`Download SVG QR code for ${item.title || item.shortCode}`}
                  disabled={Boolean(downloading)}
                  onClick={() => download(item, 'svg')}
                >
                  <span className="qr-svg-label">SVG</span>
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  title="Copy short URL"
                  aria-label={`Copy short URL for ${item.title || item.shortCode}`}
                  onClick={() => copyShortUrl(item)}
                >
                  {copiedId === item._id ? <Check size={15} /> : <Copy size={15} />}
                </button>
                <a
                  href={item.shortLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="icon-btn"
                  title="Open short URL"
                  aria-label={`Open short URL for ${item.title || item.shortCode}`}
                >
                  <ExternalLink size={15} />
                </a>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}