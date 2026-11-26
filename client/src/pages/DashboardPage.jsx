import React, { useState, useEffect } from 'react';
import { api } from '../services/api.js';
import { EmptyState } from '../components/common/EmptyState.jsx';
import './DashboardPage.css';

export function DashboardPage({ onNavigateToMembers, onRegisterMember }) {
  const [stats, setStats] = useState({
    totalMembers: 0,
    activeMembers: 0,
    inactiveMembers: 0,
    totalPointsInCirculation: 0,
    recentTransactions: []
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchStats = async () => {
    setIsLoading(true);
    setError('');
    try {
      const res = await api.getDashboardStats();
      if (res.data) {
        setStats(res.data);
      }
    } catch (err) {
      setError(err.message || 'Unable to retrieve dashboard metrics from server.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  return (
    <div className="dashboard-page">
      <div className="dashboard-header">
        <div>
          <h1 className="page-title">Operations Dashboard</h1>
          <p className="page-subtitle">Real-time frequent flyer program metrics, account status, and transaction activity.</p>
        </div>
        <div className="dashboard-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={fetchStats}
            disabled={isLoading}
          >
            Refresh Metrics
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={onRegisterMember}
          >
            + Register Member
          </button>
        </div>
      </div>

      {error && (
        <div className="alert-banner alert-error" role="alert">
          <span>{error}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={fetchStats}>
            Retry
          </button>
        </div>
      )}

      {/* KPI Bento Grid */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">Total Members</span>
          <span className="kpi-value">{isLoading ? '...' : stats.totalMembers.toLocaleString()}</span>
          <span className="kpi-subtext">Registered frequent flyer accounts</span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Active Members</span>
          <span className="kpi-value">{isLoading ? '...' : stats.activeMembers.toLocaleString()}</span>
          <span className="kpi-subtext">Available for points transactions</span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Inactive Members</span>
          <span className="kpi-value">{isLoading ? '...' : stats.inactiveMembers.toLocaleString()}</span>
          <span className="kpi-subtext">Deactivated / locked profiles</span>
        </div>

        <div className="kpi-card kpi-highlight">
          <span className="kpi-label">Points In Circulation</span>
          <span className="kpi-value">{isLoading ? '...' : `${stats.totalPointsInCirculation.toLocaleString()} pts`}</span>
          <span className="kpi-subtext">Total active balance across network</span>
        </div>
      </div>

      {/* Recent Ledger Activity */}
      <div className="recent-activity-section">
        <div className="section-header">
          <div>
            <h2 className="section-title">Recent Points Activity</h2>
            <p className="section-subtitle">Real-time immutable ledger feed of points operations across the airline.</p>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onNavigateToMembers}
          >
            View All Members &rarr;
          </button>
        </div>

        {isLoading ? (
          <div className="loading-state-wrapper" role="status" aria-label="Loading recent activity">
            <div className="loading-spinner large" />
            <p>Loading activity ledger...</p>
          </div>
        ) : !stats.recentTransactions || stats.recentTransactions.length === 0 ? (
          <EmptyState
            title="No recent activity recorded"
            description="When airport floor agents credit or debit points, ledger records will appear here in real-time."
            actionLabel="View Members Directory"
            onAction={onNavigateToMembers}
          />
        ) : (
          <div className="table-responsive">
            <table className="data-table" aria-label="Recent Points Ledger Activity">
              <thead>
                <tr>
                  <th scope="col">Timestamp</th>
                  <th scope="col">Membership ID</th>
                  <th scope="col">Type</th>
                  <th scope="col">Amount</th>
                  <th scope="col">Reason</th>
                  <th scope="col">Balance Change</th>
                </tr>
              </thead>
              <tbody>
                {stats.recentTransactions.map((tx) => (
                  <tr key={tx._id || tx.transactionId}>
                    <td className="text-muted text-xs">
                      {tx.createdAt ? new Date(tx.createdAt).toLocaleString() : 'Just now'}
                    </td>
                    <td className="font-mono font-medium">{tx.membershipId}</td>
                    <td>
                      <span className={`badge ${tx.type === 'DEBIT' ? 'badge-debit' : 'badge-credit'}`}>
                        {tx.type}
                      </span>
                    </td>
                    <td className="font-bold">
                      {tx.type === 'DEBIT' ? `-${tx.amount.toLocaleString()}` : `+${tx.amount.toLocaleString()}`} pts
                    </td>
                    <td>{tx.reason}</td>
                    <td className="text-muted font-mono text-xs">
                      {tx.balanceBefore?.toLocaleString()} &rarr; {tx.balanceAfter?.toLocaleString()} pts
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
