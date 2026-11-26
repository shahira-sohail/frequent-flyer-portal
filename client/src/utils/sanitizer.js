/**
 * Sanitizes user input before storing in application state.
 * Strips script tags, HTML tags, and event handlers.
 * @param {string} input - User string input
 * @returns {string} Sanitized string
 */
export function sanitizeInput(input) {
  if (typeof input !== 'string') return input;
  return input
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/on\w+\s*=\s*(?:["'][^"']*["']|[^\s>]+)/gi, '')
    .replace(/<[^>]*>/g, '')
    .trim();
}
