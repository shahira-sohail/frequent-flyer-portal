import crypto from 'crypto';

const ALPHANUMERIC = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/**
 * Generates a unique uppercase alphanumeric Membership ID: FF-XXXXXX
 * @returns {string} Membership ID (e.g., FF-8A91B2)
 */
export function generateMembershipId() {
  const bytes = crypto.randomBytes(6);
  let result = '';
  for (let i = 0; i < 6; i++) {
    result += ALPHANUMERIC[bytes[i] % ALPHANUMERIC.length];
  }
  return `FF-${result}`;
}
