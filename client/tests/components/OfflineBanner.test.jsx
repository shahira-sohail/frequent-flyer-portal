import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { OfflineBanner } from '../../src/components/layout/OfflineBanner.jsx';

describe('Unit: OfflineBanner Component (Dual Network Failure Detection)', () => {
  it('renders persistent warning banner when offline and calls onRetry when clicked', () => {
    const handleRetry = vi.fn();

    render(
      <OfflineBanner
        isOffline={true}
        errorMessage="Network disconnection detected. You are currently working offline."
        onRetry={handleRetry}
      />
    );

    const banner = screen.getByRole('alert');
    expect(banner).toBeInTheDocument();
    expect(screen.getByText(/network disconnection detected/i)).toBeInTheDocument();

    const retryButton = screen.getByRole('button', { name: /retry/i });
    expect(retryButton).toBeInTheDocument();

    fireEvent.click(retryButton);
    expect(handleRetry).toHaveBeenCalledTimes(1);
  });

  it('renders nothing when online', () => {
    const { container } = render(
      <OfflineBanner
        isOffline={false}
        onRetry={() => {}}
      />
    );

    expect(container.firstChild).toBeNull();
  });
});
