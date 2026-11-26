import { describe, it, expect } from 'vitest';
import { generateMembershipId } from '../../src/utils/idGenerator.js';

describe('Unit: Membership ID Generator', () => {
  it('generates an ID adhering to the standard format FF-XXXXXX (6 alphanumeric chars)', () => {
    const id = generateMembershipId();
    expect(id).toMatch(/^FF-[0-9A-Z]{6}$/);
  });

  it('generates unique IDs across 100 consecutive generations with zero immediate collisions', () => {
    const ids = new Set();
    for (let i = 0; i < 100; i++) {
      const id = generateMembershipId();
      expect(ids.has(id)).toBe(false);
      ids.add(id);
    }
    expect(ids.size).toBe(100);
  });
});
