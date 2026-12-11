import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  ExternalLink,
  ImagePlus,
  Circle,
  PanelsTopLeft,
  QrCode,
  RefreshCw,
  RotateCcw,
  Square,
  Trash2,
} from 'lucide-react';
import Button from '../components/Button';
import { shortUrlsApi } from '../services/api';
import {
  createQrMatrix,
  downloadQrPng,
  downloadQrSvg,
  getContrastRatio,
  getQrPayload,
  QR_PRESETS,
  renderQrCanvas,
  validateQrLogoFile,
} from '../utils/qrCode';

const INITIAL_STYLE = {
  foreground: '#F28C38',
  background: '#FFFFFF',
  shape: 'square',
  logoDataUrl: '',
  logoName: '',
  logoSize: 16,
};

function readLogo(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => {
        if (image.naturalWidth > 2048 || image.naturalHeight > 2048) {
          reject(new Error('Logo dimensions must be 2048 × 2048 pixels or smaller.'));
          return;
        }
        resolve(reader.result);
      };
      image.onerror = () => reject(new Error('This image could not be decoded. Choose a valid PNG, JPEG, or WebP file.'));
      image.src = reader.result;
    };
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.readAsDataURL(file);
  });
}

export default function QrStudioPage() {
  const { id } = useParams();
  const canvasRef = useRef(null);
  const fileInputRef = useRef(null);
  const [shortUrl, setShortUrl] = useState(null);
  const [style, setStyle] = useState(INITIAL_STYLE);
  const [loading, setLoading] = useState(true);
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [copied, setCopied] = useState(false);
  const [regeneration, setRegeneration] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    shortUrlsApi.getById(id)
      .then((response) => {
        if (active) setShortUrl(response.shortUrl);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || 'Could not load this short URL.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [id]);

  const payload = shortUrl ? getQrPayload(shortUrl.shortLink) : '';
  const contrast = getContrastRatio(style.foreground, style.background);

  useEffect(() => {
    if (!payload || !canvasRef.current) return undefined;
    let active = true;
    setRendering(true);
    try {
      createQrMatrix(payload, style.logoDataUrl ? 'H' : 'M');
      renderQrCanvas(canvasRef.current, {
        value: payload,
        foreground: style.foreground,
        background: style.background,
        style: style.shape,
        logoDataUrl: style.logoDataUrl,
        logoSize: style.logoSize,
      }, () => active)
        .catch((renderError) => {
          if (active) setError(renderError.message || 'Could not render the QR preview.');
        })
        .finally(() => {
          if (active) setRendering(false);
        });
    } catch (renderError) {
      setError(renderError.message || 'Could not render the QR preview.');
      setRendering(false);
    }
    return () => { active = false; };
  }, [payload, style, regeneration]);

  const updateStyle = (changes) => setStyle((current) => ({ ...current, ...changes }));

  const handleLogo = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError('');
    try {
      validateQrLogoFile(file);
    } catch (validationError) {
      setError(validationError.message);
      return;
    }
    try {
      const logoDataUrl = await readLogo(file);
      updateStyle({ logoDataUrl, logoName: file.name.slice(0, 100) });
    } catch (logoError) {
      setError(logoError.message);
    }
  };

  const resetStyle = () => {
    setStyle(INITIAL_STYLE);
    setFeedback('QR style reset to orange.');
    window.setTimeout(() => setFeedback(''), 2200);
  };

  const copyShortUrl = async () => {
    try {
      await navigator.clipboard.writeText(shortUrl.shortLink);
      setCopied(true);
      setFeedback('Short URL copied.');
      window.setTimeout(() => setCopied(false), 1800);
      window.setTimeout(() => setFeedback(''), 2400);
    } catch {
      setError('Could not copy the short URL.');
    }
  };

  const download = async (format) => {
    setError('');
    try {
      const options = {
        foreground: style.foreground,
        background: style.background,
        style: style.shape,
        logoDataUrl: style.logoDataUrl,
        logoSize: style.logoSize,
      };
      const filename = shortUrl.title || shortUrl.shortCode;
      if (format === 'png') await downloadQrPng(payload, options, filename);
      else downloadQrSvg(payload, options, filename);
      setFeedback(`${format.toUpperCase()} QR downloaded.`);
      window.setTimeout(() => setFeedback(''), 2500);
    } catch (downloadError) {
      setError(downloadError.message || `Could not create the ${format.toUpperCase()} file.`);
    }
  };

  if (loading) return <div className="card qr-state" role="status">Loading QR studio…</div>;
  if (!shortUrl) {
    return (
      <div>
        {error && <div className="alert alert-error">{error}</div>}
        <Link className="qr-back-link" to="/qr-codes"><ArrowLeft size={15} />Back to QR Codes</Link>
      </div>
    );
  }

  return (
    <div className="qr-studio-page">
      <div className="page-header">
        <div>
          <Link className="qr-back-link" to="/qr-codes"><ArrowLeft size={15} />All QR Codes</Link>
          <h2 className="page-heading">QR Code Studio</h2>
          <p className="page-description">Style and export a trackable QR code for {shortUrl.title || shortUrl.shortCode}.</p>
        </div>
        <div className="qr-header-actions">
          <Button variant="secondary" onClick={() => setRegeneration((count) => count + 1)}>
            <RefreshCw size={15} />Regenerate
          </Button>
          <Button variant="secondary" onClick={resetStyle}>
            <RotateCcw size={15} />Reset style
          </Button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {feedback && <div className="alert alert-success">{feedback}</div>}
      {!shortUrl.isActive && <div className="notice-box">This short URL is inactive. Its QR code will not redirect until it is reactivated.</div>}

      <div className="qr-studio-layout">
        <section className="qr-preview-panel" aria-label="QR code preview">
          <div className="qr-preview-heading">
            <div>
              <span className="qr-eyebrow">LIVE PREVIEW</span>
              <h3>{shortUrl.title || shortUrl.shortCode}</h3>
            </div>
            <span className="qr-live-indicator"><span />Live</span>
          </div>
          <div className="qr-canvas-frame">
            <canvas ref={canvasRef} width="1024" height="1024" aria-label="Generated QR code" />
            {rendering && <div className="qr-rendering" role="status">Updating preview…</div>}
          </div>
          <p className="qr-preview-caption">Scans open your LinkNest short URL and are tracked as QR scans.</p>
          <div className="qr-preview-actions">
            <Button onClick={() => download('png')} disabled={rendering}>
              <Download size={15} />Download PNG
            </Button>
            <Button variant="secondary" onClick={() => download('svg')} disabled={rendering}>
              <Download size={15} />Download SVG
            </Button>
          </div>
          <div className="qr-link-details">
            <div>
              <span>Original URL</span>
              <p title={shortUrl.originalUrl}>{shortUrl.originalUrl}</p>
            </div>
            <div>
              <span>Short URL</span>
              <div className="qr-short-url-value">
                <a href={shortUrl.shortLink} target="_blank" rel="noopener noreferrer">{shortUrl.shortLink}</a>
                <button type="button" className="icon-btn" onClick={copyShortUrl} title="Copy short URL" aria-label="Copy short URL">
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                </button>
                <a className="icon-btn" href={shortUrl.shortLink} target="_blank" rel="noopener noreferrer" title="Open short URL" aria-label="Open short URL">
                  <ExternalLink size={14} />
                </a>
              </div>
            </div>
          </div>
        </section>

        <section className="qr-controls-panel" aria-label="QR code customization">
          <div className="qr-section-heading"><span>01</span><h3>Colour</h3></div>
          <div className="qr-color-inputs">
            <label>
              <span>Foreground</span>
              <span className="qr-color-control"><input type="color" value={style.foreground} onChange={(event) => updateStyle({ foreground: event.target.value })} /><code>{style.foreground.toUpperCase()}</code></span>
            </label>
            <label>
              <span>Background</span>
              <span className="qr-color-control"><input type="color" value={style.background} onChange={(event) => updateStyle({ background: event.target.value })} /><code>{style.background.toUpperCase()}</code></span>
            </label>
          </div>
          <div className="qr-presets" aria-label="Colour presets">
            {QR_PRESETS.map((preset) => (
              <button
                key={preset.name}
                type="button"
                className={`qr-preset ${style.foreground === preset.foreground && style.background === preset.background ? 'selected' : ''}`}
                onClick={() => updateStyle({ foreground: preset.foreground, background: preset.background })}
                title={`${preset.name} and white`}
                aria-label={`${preset.name} and white preset`}
              >
                <span style={{ '--swatch': preset.foreground }} />
                <small>{preset.name}</small>
              </button>
            ))}
          </div>
          {contrast < 4.5 && <div className="qr-warning">Low contrast may make this code difficult to scan. Use a ratio of at least 4.5:1.</div>}

          <div className="qr-control-divider" />
          <div className="qr-section-heading"><span>02</span><h3>Pattern</h3></div>
          <div className="qr-shape-options" role="group" aria-label="QR pattern">
            {[
              { value: 'square', label: 'Square', icon: Square },
              { value: 'rounded', label: 'Rounded', icon: PanelsTopLeft },
              { value: 'dots', label: 'Dots', icon: Circle },
            ].map((shape) => (
              <button key={shape.value} type="button" className={style.shape === shape.value ? 'selected' : ''} onClick={() => updateStyle({ shape: shape.value })} aria-pressed={style.shape === shape.value}>
                <shape.icon size={16} aria-hidden="true" />{shape.label}
              </button>
            ))}
          </div>

          <div className="qr-control-divider" />
          <div className="qr-section-heading"><span>03</span><h3>Centre logo</h3></div>
          {style.logoDataUrl ? (
            <div className="qr-logo-row">
              <img src={style.logoDataUrl} alt="Uploaded logo preview" />
              <span title={style.logoName}>{style.logoName}</span>
              <button type="button" className="icon-btn danger" onClick={() => updateStyle({ logoDataUrl: '', logoName: '', logoSize: 16 })} title="Remove logo" aria-label="Remove uploaded logo"><Trash2 size={15} /></button>
            </div>
          ) : (
            <div className="qr-upload-row">
              <input ref={fileInputRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={handleLogo} hidden />
              <Button variant="secondary" onClick={() => fileInputRef.current?.click()}>
                <ImagePlus size={16} />Upload logo
              </Button>
              <span>PNG, JPEG or WebP · 1 MB max</span>
            </div>
          )}
          {style.logoDataUrl && (
            <label className="qr-range-control">
              <span>Logo size <strong>{style.logoSize}%</strong></span>
              <input type="range" min="10" max="26" value={style.logoSize} onChange={(event) => updateStyle({ logoSize: Number(event.target.value) })} />
              <span className="qr-range-ends"><small>Smaller</small><small>Scan risk</small></span>
            </label>
          )}
          {style.logoDataUrl && style.logoSize > 20 && <div className="qr-warning">Large centre logos can hide QR data. Reduce the size for more reliable scanning.</div>}
          <p className="qr-error-correction"><QrCode size={15} />{style.logoDataUrl ? 'High error correction is enabled for this logo.' : 'Add a logo to enable high error correction.'}</p>
        </section>
      </div>
    </div>
  );
}