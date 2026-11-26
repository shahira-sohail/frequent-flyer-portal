import { describe, it, expect, vi } from 'vitest';
import { logAnalytics } from '../../src/utils/analytics.js';

describe('Unit: Analytics Logger', () => {
  it('logs the exact expected message to console after primary staff interactions', () => {
    const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    logAnalytics();

    expect(consoleSpy).toHaveBeenCalledWith(
      '[Analytics] User interacted with End-to-End Frequent Flyer Portal'
    );

    consoleSpy.mockRestore();
  });
});
