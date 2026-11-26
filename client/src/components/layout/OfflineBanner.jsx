import React from 'react';
import './OfflineBanner.css';

export function OfflineBanner({
  isOffline = false,
  errorMessage = 'Network disconnection detected. You are currently working offline.',
  onRetry
}) {
  if (!isOffline) return null;

  return (
    <div className="offline-banner" role="alert" aria-live="polite">
      <div className="offline-banner-content">
        <svg
          className="offline-icon"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <line x1="1" y1="1" x2="23" y2="23" />
          <path d="M16.72 11.06A10.94 10.94 0 0 1 19 12.55" />
          <path d="M5 12.55a10.94 10.94 0 0 1 5.17-2.39" />
          <path d="M10.71 5.05A16 16 0 0 1 22.58 9" />
          <path d="M1.42 9a15.91 15.91 0 0 1 4.7-2.88" />
          <path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
          <line x1="12" y1="20" x2="12.01" y2="20" />
        </svg>
        <span className="offline-message">{errorMessage}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          className="btn btn-secondary offline-retry-btn"
          onClick={onRetry}
        >
          Retry Connection
        </button>
      )}
    </div>
  );
}
