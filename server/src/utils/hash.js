import crypto from 'crypto';

/**
 * Computes a deterministic SHA-256 hash of a payload object by sorting its keys.
 * @param {object} payload - Request payload
 * @returns {string} Hex-encoded SHA-256 fingerprint
 */
export function computePayloadHash(payload) {
  if (!payload || typeof payload !== 'object') {
    return crypto.createHash('sha256').update(String(payload)).digest('hex');
  }

  // Canonicalize object by recursively sorting keys
  function sortKeys(obj) {
    if (obj === null || typeof obj !== 'object') return obj;
    if (Array.isArray(obj)) return obj.map(sortKeys);
    return Object.keys(obj)
      .sort()
      .reduce((acc, key) => {
        acc[key] = sortKeys(obj[key]);
        return acc;
      }, {});
  }

  const canonicalJson = JSON.stringify(sortKeys(payload));
  return crypto.createHash('sha256').update(canonicalJson).digest('hex');
}
