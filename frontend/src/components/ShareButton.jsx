import { useState } from 'react';
import { Share2, Copy, Check } from 'lucide-react';

/**
 * ShareButton
 * Uses the native Web Share API when available (mobile, some desktop browsers).
 * Falls back to clipboard copy on platforms that don't support navigator.share.
 *
 * Props:
 *   shortLink  – the full short URL string  (e.g. "https://short.ly/abc123")
 *   title      – optional title of the short URL
 *   size       – icon size (default 15)
 *   className  – extra class names for the button (default "icon-btn")
 */
export default function ShareButton({ shortLink, title = '', size = 15, className = 'icon-btn' }) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const canNativeShare =
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function';

  async function handleShare() {
    setError('');

    // ── Native share (mobile + modern desktop) ──────────────────
    if (canNativeShare) {
      try {
        await navigator.share({
          title: title || 'LinkNest short link',
          text: title ? `${title}\n${shortLink}` : shortLink,
          url: shortLink,
        });
        return;
      } catch (err) {
        // User cancelled or permission denied – fall through to clipboard copy
        if (err.name === 'AbortError') return; // user cancelled deliberately
        // Any other error: fall through to clipboard
      }
    }

    // ── Clipboard copy fallback ──────────────────────────────────
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shortLink);
      } else {
        // Older browser fallback
        const textarea = document.createElement('textarea');
        textarea.value = shortLink;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setError('Could not copy. Please copy the URL manually.');
      setTimeout(() => setError(''), 3000);
    }
  }

  return (
    <div style={{ position: 'relative', display: 'inline-flex', flexDirection: 'column', alignItems: 'center' }}>
      <button
        type="button"
        className={`${className}${copied ? ' share-copied' : ''}`}
        onClick={handleShare}
        title={copied ? 'Copied!' : canNativeShare ? 'Share link' : 'Copy link'}
        aria-label={copied ? 'Copied!' : canNativeShare ? 'Share link' : 'Copy short link'}
      >
        {copied ? <Check size={size} /> : canNativeShare ? <Share2 size={size} /> : <Copy size={size} />}
      </button>

      {/* Tiny tooltip-style "Copied!" badge */}
      {copied && (
        <span
          style={{
            position: 'absolute',
            bottom: 'calc(100% + 6px)',
            left: '50%',
            transform: 'translateX(-50%)',
            background: '#292929',
            color: '#ffffff',
            fontSize: '0.7rem',
            fontWeight: 600,
            padding: '3px 8px',
            borderRadius: '4px',
            whiteSpace: 'nowrap',
            pointerEvents: 'none',
            zIndex: 20,
          }}
          aria-live="polite"
        >
          Copied!
        </span>
      )}

      {/* Error tooltip */}
      {error && (
        <span
          style={{
            position: 'absolute',
            bottom: 'calc(100% + 6px)',
            left: '50%',
            transform: 'translateX(-50%)',
            background: '#E94B4B',
            color: '#ffffff',
            fontSize: '0.7rem',
            fontWeight: 600,
            padding: '3px 8px',
            borderRadius: '4px',
            whiteSpace: 'nowrap',
            pointerEvents: 'none',
            zIndex: 20,
          }}
          aria-live="assertive"
        >
          {error}
        </span>
      )}
    </div>
  );
}
