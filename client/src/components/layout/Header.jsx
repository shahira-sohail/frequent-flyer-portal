import React from 'react';
import './Header.css';

export function Header({ isOnline = true }) {
  return (
    <header className="app-header" role="banner">
      <div className="header-left">
        <div className="airline-brand">
          <svg
            className="brand-icon"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path d="M22 2L11 13" />
            <path d="M22 2L15 22L11 13L2 9L22 2Z" />
          </svg>
          <span className="brand-name">AeroFlyer Portal</span>
        </div>
        <span className="header-badge">Terminal Operations</span>
      </div>

      <div className="header-right">
        <div className="connection-pill" title={isOnline ? 'System is online' : 'System is offline'}>
          <span className={`status-dot ${isOnline ? 'online' : 'offline'}`} />
          <span className="status-text">{isOnline ? 'Live Network' : 'Offline'}</span>
        </div>

        <div className="staff-badge">
          <span className="staff-avatar" aria-hidden="true">AG</span>
          <div className="staff-info">
            <span className="staff-name">Agent Staff</span>
            <span className="staff-role">Floor Operations</span>
          </div>
        </div>
      </div>
    </header>
  );
}
