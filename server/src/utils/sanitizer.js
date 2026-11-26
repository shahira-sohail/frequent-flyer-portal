/**
 * Strips script tags, onerror/onload event handlers, and HTML tags from user text input.
 * @param {string} text - User input string
 * @returns {string} Sanitized string
 */
export function sanitizeText(text) {
  if (typeof text !== 'string') return text;
  return text
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/on\w+\s*=\s*(?:["'][^"']*["']|[^\s>]+)/gi, '')
    .replace(/<[^>]*>/g, '')
    .trim();
}

/**
 * Recursively strips MongoDB operator keys (starting with $) from an object.
 * @param {any} obj - Request payload object or value
 * @returns {any} Sanitized object
 */
export function sanitizeObject(obj) {
  if (obj === null || typeof obj !== 'object') {
    return obj;
  }

  if (Array.isArray(obj)) {
    return obj.map(item => sanitizeObject(item));
  }

  const clean = {};
  for (const key of Object.keys(obj)) {
    if (!key.startsWith('$')) {
      clean[key] = sanitizeObject(obj[key]);
    }
  }
  return clean;
}
