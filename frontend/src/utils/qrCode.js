import QRCode from 'qrcode';

export const QR_PRESETS = [
  { name: 'Orange', foreground: '#F28C38', background: '#FFFFFF' },
  { name: 'Coral', foreground: '#E94B4B', background: '#FFFFFF' },
  { name: 'Black', foreground: '#171717', background: '#FFFFFF' },
  { name: 'Green', foreground: '#18794E', background: '#FFFFFF' },
  { name: 'Navy', foreground: '#183153', background: '#FFFFFF' },
];

const DEFAULT_OPTIONS = {
  foreground: '#F28C38',
  background: '#FFFFFF',
  style: 'square',
  logoDataUrl: '',
  logoSize: 16,
};

export const MAX_QR_LOGO_BYTES = 1024 * 1024;
export const QR_LOGO_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

export function validateQrLogoFile(file) {
  if (!file || !QR_LOGO_MIME_TYPES.includes(file.type)) {
    throw new Error('Choose a PNG, JPEG, or WebP image. SVG files are not accepted.');
  }
  if (file.size > MAX_QR_LOGO_BYTES) {
    throw new Error('Logo files must be 1 MB or smaller.');
  }
  return true;
}

export function getQrPayload(shortLink) {
  const url = new URL(shortLink);
  url.searchParams.set('source', 'qr');
  return url.toString();
}

export function createQrMatrix(value, errorCorrectionLevel = 'M') {
  return QRCode.create(value, { errorCorrectionLevel });
}

function safeColor(value, fallback) {
  return /^#[\da-f]{6}$/i.test(value || '') ? value : fallback;
}

function safeLogoDataUrl(value) {
  return /^data:image\/(?:png|jpeg|webp);base64,[a-z\d+/]+=*$/i.test(value || '')
    ? value
    : '';
}

function escapeXml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&apos;',
  })[character]);
}

export function getContrastRatio(firstColor, secondColor) {
  const luminance = (color) => {
    const channels = color.match(/[\da-f]{2}/gi).map((channel) => parseInt(channel, 16) / 255);
    const linear = channels.map((channel) => (
      channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
    ));
    return (0.2126 * linear[0]) + (0.7152 * linear[1]) + (0.0722 * linear[2]);
  };

  const light = Math.max(luminance(firstColor), luminance(secondColor));
  const dark = Math.min(luminance(firstColor), luminance(secondColor));
  return (light + 0.05) / (dark + 0.05);
}

export function createQrSvg(value, options = {}) {
  const settings = { ...DEFAULT_OPTIONS, ...options };
  const logoDataUrl = safeLogoDataUrl(settings.logoDataUrl);
  const qr = createQrMatrix(value, logoDataUrl ? 'H' : 'M');
  const quietZone = 4;
  const size = qr.modules.size + quietZone * 2;
  const foreground = safeColor(settings.foreground, DEFAULT_OPTIONS.foreground);
  const background = safeColor(settings.background, DEFAULT_OPTIONS.background);
  const modules = [];

  for (let row = 0; row < qr.modules.size; row += 1) {
    for (let column = 0; column < qr.modules.size; column += 1) {
      if (!qr.modules.get(row, column)) continue;
      const x = column + quietZone;
      const y = row + quietZone;
      if (settings.style === 'dots') {
        modules.push(`<circle cx="${x + 0.5}" cy="${y + 0.5}" r="0.43"/>`);
      } else if (settings.style === 'rounded') {
        modules.push(`<rect x="${x + 0.04}" y="${y + 0.04}" width="0.92" height="0.92" rx="0.24"/>`);
      } else {
        modules.push(`<rect x="${x}" y="${y}" width="1" height="1"/>`);
      }
    }
  }

  let logo = '';
  if (logoDataUrl) {
    const logoExtent = Math.max(1, Math.min(30, Number(settings.logoSize) || 16)) / 100 * qr.modules.size;
    const logoX = (size - logoExtent) / 2;
    const backingExtent = logoExtent * 1.24;
    const backingX = (size - backingExtent) / 2;
    logo = `<circle cx="${size / 2}" cy="${size / 2}" r="${backingExtent / 2}" fill="${background}"/><image href="${escapeXml(logoDataUrl)}" x="${logoX}" y="${logoX}" width="${logoExtent}" height="${logoExtent}" preserveAspectRatio="xMidYMid meet"/>`;
  }

  const pixelSize = 1024;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${pixelSize}" height="${pixelSize}" viewBox="0 0 ${size} ${size}"><rect width="${size}" height="${size}" fill="${background}"/><g fill="${foreground}">${modules.join('')}</g>${logo}</svg>`;
}

function drawRoundedRect(context, x, y, width, height, radius) {
  if (typeof context.roundRect === 'function') {
    context.beginPath();
    context.roundRect(x, y, width, height, radius);
    context.fill();
    return;
  }
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + width, y, x + width, y + height, radius);
  context.arcTo(x + width, y + height, x, y + height, radius);
  context.arcTo(x, y + height, x, y, radius);
  context.arcTo(x, y, x + width, y, radius);
  context.fill();
}

export async function renderQrCanvas(canvas, options, shouldApply = () => true) {
  const settings = { ...DEFAULT_OPTIONS, ...options };
  const logoDataUrl = safeLogoDataUrl(settings.logoDataUrl);
  const qr = createQrMatrix(settings.value, logoDataUrl ? 'H' : 'M');
  const quietZone = 4;
  const totalSize = qr.modules.size + quietZone * 2;
  const foreground = safeColor(settings.foreground, DEFAULT_OPTIONS.foreground);
  const background = safeColor(settings.background, DEFAULT_OPTIONS.background);
  const context = canvas.getContext('2d');
  const scale = canvas.width / totalSize;

  context.fillStyle = background;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = foreground;

  for (let row = 0; row < qr.modules.size; row += 1) {
    for (let column = 0; column < qr.modules.size; column += 1) {
      if (!qr.modules.get(row, column)) continue;
      const x = (column + quietZone) * scale;
      const y = (row + quietZone) * scale;
      if (settings.style === 'dots') {
        context.beginPath();
        context.arc(x + scale / 2, y + scale / 2, scale * 0.43, 0, Math.PI * 2);
        context.fill();
      } else if (settings.style === 'rounded') {
        drawRoundedRect(context, x + scale * 0.04, y + scale * 0.04, scale * 0.92, scale * 0.92, scale * 0.24);
      } else {
        context.fillRect(x, y, Math.ceil(scale), Math.ceil(scale));
      }
    }
  }

  if (logoDataUrl) {
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error('The selected logo could not be decoded.'));
      image.src = logoDataUrl;
    });
    if (!shouldApply()) return;

    const logoExtent = Math.max(1, Math.min(30, Number(settings.logoSize) || 16)) / 100 * qr.modules.size * scale;
    const x = (canvas.width - logoExtent) / 2;
    const y = (canvas.height - logoExtent) / 2;
    const backingExtent = logoExtent * 1.24;
    context.fillStyle = background;
    context.beginPath();
    context.arc(canvas.width / 2, canvas.height / 2, backingExtent / 2, 0, Math.PI * 2);
    context.fill();
    context.drawImage(image, x, y, logoExtent, logoExtent);
  }
}

export function sanitizeQrFilename(value) {
  const safeName = String(value || 'linknest-qr')
    .replace(/[^a-z\d_-]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return safeName || 'linknest-qr';
}

function saveBlob(blob, filename) {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

export async function downloadQrPng(value, options = {}, filename = 'linknest-qr') {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  await renderQrCanvas(canvas, { ...options, value });
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('PNG export could not be created.');
  saveBlob(blob, `${sanitizeQrFilename(filename)}.png`);
}

export function downloadQrSvg(value, options = {}, filename = 'linknest-qr') {
  const svg = createQrSvg(value, options);
  saveBlob(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), `${sanitizeQrFilename(filename)}.svg`);
}