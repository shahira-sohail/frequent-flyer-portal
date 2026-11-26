import { describe, it, expect } from 'vitest';
import { sanitizeText, sanitizeObject } from '../../src/utils/sanitizer.js';

describe('Unit: Input Sanitization (XSS & NoSQL Protection)', () => {
  it('strips script tags and malicious event handlers from user text inputs', () => {
    const maliciousInput = '<script>alert("xss")</script>Hello World';
    const cleaned = sanitizeText(maliciousInput);
    expect(cleaned).not.toContain('<script>');
    expect(cleaned).not.toContain('</script>');
    expect(cleaned).toContain('Hello World');

    const onloadPayload = '<img src=x onerror=alert(1) />';
    const cleanedImg = sanitizeText(onloadPayload);
    expect(cleanedImg).not.toContain('onerror');
  });

  it('strips MongoDB operator keys ($gt, $ne, $where) from nested objects', () => {
    const maliciousPayload = {
      email: { $ne: null },
      name: 'Safe Name',
      nested: {
        $gt: 0,
        validKey: 'validValue'
      }
    };
    const cleaned = sanitizeObject(maliciousPayload);
    expect(cleaned.email).not.toHaveProperty('$ne');
    expect(cleaned.nested).not.toHaveProperty('$gt');
    expect(cleaned.name).toBe('Safe Name');
    expect(cleaned.nested.validKey).toBe('validValue');
  });
});
