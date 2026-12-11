import crypto from 'crypto';

const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const RESERVED_ALIASES = new Set(['api', 'health', 'favicon.ico', 'robots.txt']);

/**
 * Generates a URL-safe random Base62 short code of the given length
 * using Node's cryptographically strong randomBytes.
 */
export function generateShortCode(length = 7) {
  const bytes = crypto.randomBytes(length);
  let code = '';
  for (let i = 0; i < length; i += 1) {
    code += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return code;
}

/**
 * Validates an optional custom alias:
 * 3-30 characters, letters, numbers, hyphens, and underscores only.
 */
export function validateCustomAlias(alias) {
  if (typeof alias !== 'string') return false;
  const trimmed = alias.trim();
  if (!/^[a-zA-Z0-9_-]{3,30}$/.test(trimmed)) {
    return false;
  }
  if (RESERVED_ALIASES.has(trimmed.toLowerCase())) {
    return false;
  }
  return true;
}
