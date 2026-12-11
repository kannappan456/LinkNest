import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createQrMatrix,
  createQrSvg,
  getContrastRatio,
  getQrPayload,
  sanitizeQrFilename,
  validateQrLogoFile,
  MAX_QR_LOGO_BYTES,
  QR_PRESETS,
} from '../src/utils/qrCode.js';

const shortLink = 'https://lnk.example/abc123';

test('QR payload targets the working short URL and marks QR traffic', () => {
  assert.equal(getQrPayload(shortLink), `${shortLink}?source=qr`);
  assert.equal(getQrPayload(`${shortLink}?campaign=spring`), `${shortLink}?campaign=spring&source=qr`);
});

test('local QR encoder creates a matrix for the QR payload', () => {
  const payload = getQrPayload(shortLink);
  const qr = createQrMatrix(payload);
  assert.ok(qr.modules.size >= 21);
  assert.equal(qr.modules.size % 4, 1);
});

test('SVG export preserves the chosen colours and supported module styles', () => {
  for (const style of ['square', 'rounded', 'dots']) {
    const svg = createQrSvg(getQrPayload(shortLink), {
      foreground: '#183153',
      background: '#FFFFFF',
      style,
    });
    assert.match(svg, /<svg xmlns=/);
    assert.match(svg, /fill="#183153"/);
    assert.match(svg, /fill="#FFFFFF"/);
    assert.match(svg, style === 'dots' ? /<circle/ : /<rect/);
  }
});

test('logo SVG uses high correction and accepts only raster data URLs', () => {
  const logo = 'data:image/png;base64,aGVsbG8=';
  const svg = createQrSvg(getQrPayload(shortLink), { logoDataUrl: logo });
  assert.match(svg, /<image href="data:image\/png;base64,aGVsbG8="/);
  assert.doesNotMatch(createQrSvg(shortLink, { logoDataUrl: 'data:image/svg+xml,<svg/>' }), /<image/);
});

test('presets, contrast warnings, and download filenames are deterministic', () => {
  assert.deepEqual(QR_PRESETS.map(({ name }) => name), ['Orange', 'Coral', 'Black', 'Green', 'Navy']);
  assert.ok(getContrastRatio('#000000', '#FFFFFF') > 20);
  assert.ok(getContrastRatio('#FFFFFF', '#F6BE45') < 2);
  assert.equal(sanitizeQrFilename('../../Launch link'), 'Launch-link');
});

test('logo upload validation rejects unsupported and oversized files', () => {
  assert.equal(validateQrLogoFile({ type: 'image/png', size: MAX_QR_LOGO_BYTES }), true);
  assert.throws(() => validateQrLogoFile({ type: 'image/svg+xml', size: 12 }), /SVG files are not accepted/);
  assert.throws(() => validateQrLogoFile({ type: 'image/png', size: MAX_QR_LOGO_BYTES + 1 }), /1 MB or smaller/);
});