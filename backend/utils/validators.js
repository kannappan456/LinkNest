/**
 * Validates that a string is a valid HTTP or HTTPS URL.
 */
export function isValidHttpUrl(value) {
  if (typeof value !== 'string' || !value.trim()) {
    return false;
  }
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Normalises comma-separated tag text or an array of tags
 * into a deduplicated array of trimmed, non-empty strings.
 */
export function normalizeTags(input) {
  if (!input) return [];

  const rawList = Array.isArray(input)
    ? input
    : typeof input === 'string'
      ? input.split(',')
      : [];

  const seen = new Set();
  const result = [];

  for (const item of rawList) {
    const cleaned = String(item).trim().toLowerCase();
    if (cleaned && !seen.has(cleaned)) {
      seen.add(cleaned);
      result.push(cleaned);
    }
  }

  return result;
}

/**
 * Escapes special regex characters in user search strings.
 */
export function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
