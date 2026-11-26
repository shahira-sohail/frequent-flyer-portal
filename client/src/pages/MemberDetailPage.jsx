import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../services/api.js';
import { PointsModal } from '../components/points/PointsModal.jsx';
import { MemberForm } from '../components/members/MemberForm.jsx';
import { Modal } from '../components/common/Modal.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { logAnalytics } from '../utils/analytics.js';
import './MemberDetailPage.css';

export function MemberDetailPage({ memberId, onBack }) {
  const [member, setMember] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const [isPointsModalOpen, setIsPointsModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isStatusConfirmOpen, setIsStatusConfirmOpen] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const [memberRes, txRes] = await Promise.all([
        api.getMemberById(memberId),
        api.getTransactions(memberId)
      ]);
      setMember(memberRes.data);
      setTransactions(txRes.data || []);
    } catch (err) {
      setError(err.message || 'Unable to retrieve member profile.');
    } finally {
      setIsLoading(false);
    }
  }, [memberId]);

  useEffect(() => {
    if (memberId) {
      loadData();
    }
  }, [memberId, loadData]);

  const handlePointsAdjustment = async (payload) => {
    await api.createTransaction(member._id, payload);
    logAnalytics('Points Adjusted on Profile');
    setIsPointsModalOpen(false);
    loadData();
  };

  const handleUpdateMember = async (payload) => {
    await api.updateMember(member._id, payload);
    logAnalytics('Member Profile Updated');
    setIsEditModalOpen(false);
    loadData();
  };

  const handleToggleStatus = async () => {
    const nextStatus = member.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await api.updateMemberStatus(member._id, nextStatus);
      logAnalytics('Member Status Toggled on Profile');
      setIsStatusConfirmOpen(false);
      loadData();
    } catch (err) {
      setError(`Failed to update status: ${err.message}`);
      setIsStatusConfirmOpen(false);
    }
  };

  if (isLoading) {
    return (
      <div className="loading-state-wrapper" role="status" aria-label="Loading member profile">
        <div className="loading-spinner large" />
        <p>Loading member profile and transaction ledger...</p>
      </div>
    );
  }

  if (error || !member) {
    return (
      <div className="member-detail-error">
        <div className="alert-banner alert-error" role="alert">
          <span>{error || 'Member not found.'}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={loadData}>
            Retry
          </button>
        </div>
        <button type="button" className="btn btn-secondary mt-md" onClick={onBack}>
          &larr; Back to Members Directory
        </button>
      </div>
    );
  }

  return (
    <div className="member-detail-page">
      <div className="detail-top-nav">
        <button type="button" className="btn btn-secondary btn-sm" onClick={onBack}>
          &larr; Back to Members
        </button>
        <div className="detail-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setIsEditModalOpen(true)}
          >
            Edit Profile
          </button>
          <button
            type="button"
            className={`btn btn-sm ${member.status === 'ACTIVE' ? 'btn-danger' : 'btn-secondary'}`}
            onClick={() => setIsStatusConfirmOpen(true)}
          >
            {member.status === 'ACTIVE' ? 'Deactivate Member' : 'Reactivate Member'}
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setIsPointsModalOpen(true)}
            disabled={member.status === 'INACTIVE'}
            title={member.status === 'INACTIVE' ? 'Reactivate member to adjust points' : 'Adjust Points'}
          >
            Adjust Points
          </button>
        </div>
      </div>

      {member.status === 'INACTIVE' && (
        <div className="inactive-warning-callout" role="alert">
          <span className="font-bold">Notice:</span> This frequent flyer profile is currently deactivated. Points operations are blocked until the profile is reactivated.
        </div>
      )}

      {/* Member Profile Header Card */}
      <div className="profile-hero-card">
        <div className="hero-member-info">
          <div className="hero-id-row">
            <span className="hero-membership-id font-mono">{member.membershipId}</span>
            <span className={`badge badge-tier badge-${member.tier?.toLowerCase()}`}>{member.tier}</span>
            <span className={`badge badge-status badge-${member.status?.toLowerCase()}`}>{member.status}</span>
          </div>
          <h1 className="hero-member-name">{member.firstName} {member.lastName}</h1>
          <div className="hero-contact-row">
            <span><strong>Email:</strong> {member.email}</span>
            <span>&bull;</span>
            <span><strong>Phone:</strong> {member.phone}</span>
          </div>
        </div>

        <div className="hero-balance-block">
          <span className="hero-balance-label">Current Points Balance</span>
          <span className="hero-balance-value">{(member.pointsBalance || 0).toLocaleString()} <span className="pts-unit">pts</span></span>
        </div>
      </div>

      {/* Audit Meta Grid */}
      <div className="profile-meta-grid">
        <div className="meta-card">
          <span className="meta-label">Member Since</span>
          <span className="meta-value">{member.createdAt ? new Date(member.createdAt).toLocaleDateString() : 'N/A'}</span>
        </div>
        <div className="meta-card">
          <span className="meta-label">Last Updated</span>
          <span className="meta-value">{member.updatedAt ? new Date(member.updatedAt).toLocaleDateString() : 'N/A'}</span>
        </div>
        <div className="meta-card">
          <span className="meta-label">Total Transactions</span>
          <span className="meta-value">{transactions.length}</span>
        </div>
      </div>

      {/* Points Transaction Ledger */}
      <div className="transaction-ledger-section">
        <div className="section-header">
          <div>
            <h2 className="section-title">Points Transaction History</h2>
            <p className="section-subtitle">Immutable append-only ledger of all credits, debits, and compensation adjustments.</p>
          </div>
        </div>

        {transactions.length === 0 ? (
          <EmptyState
            title="No transactions recorded"
            description="This member has not had any points credited or debited yet."
            actionLabel={member.status === 'ACTIVE' ? 'Adjust Points' : undefined}
            onAction={member.status === 'ACTIVE' ? () => setIsPointsModalOpen(true) : undefined}
          />
        ) : (
          <div className="table-responsive">
            <table className="data-table" aria-label="Member Points Ledger">
              <thead>
                <tr>
                  <th scope="col">Date & Time</th>
                  <th scope="col">Transaction ID</th>
                  <th scope="col">Type</th>
                  <th scope="col">Amount</th>
                  <th scope="col">Reason</th>
                  <th scope="col">Balance Impact</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((tx) => (
                  <tr key={tx._id || tx.transactionId}>
                    <td className="text-muted text-xs">
                      {tx.createdAt ? new Date(tx.createdAt).toLocaleString() : 'N/A'}
                    </td>
                    <td className="font-mono text-xs text-muted">{tx.transactionId}</td>
                    <td>
                      <span className={`badge ${tx.type === 'DEBIT' ? 'badge-debit' : 'badge-credit'}`}>
                        {tx.type}
                      </span>
                    </td>
                    <td className="font-bold">
                      {tx.type === 'DEBIT' ? `-${tx.amount.toLocaleString()}` : `+${tx.amount.toLocaleString()}`} pts
                    </td>
                    <td>{tx.reason}</td>
                    <td className="font-mono text-xs text-muted">
                      {tx.balanceBefore?.toLocaleString()} &rarr; {tx.balanceAfter?.toLocaleString()} pts
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modals */}
      {isPointsModalOpen && (
        <PointsModal
          isOpen={isPointsModalOpen}
          member={member}
          onSubmit={handlePointsAdjustment}
          onClose={() => setIsPointsModalOpen(false)}
        />
      )}

      {isEditModalOpen && (
        <Modal
          isOpen={isEditModalOpen}
          title={`Edit Profile: ${member.firstName} ${member.lastName}`}
          onClose={() => setIsEditModalOpen(false)}
        >
          <MemberForm
            member={member}
            onSubmit={handleUpdateMember}
            onCancel={() => setIsEditModalOpen(false)}
          />
        </Modal>
      )}

      {isStatusConfirmOpen && (
        <Modal
          isOpen={isStatusConfirmOpen}
          title={member.status === 'ACTIVE' ? 'Deactivate Member' : 'Reactivate Member'}
          onClose={() => setIsStatusConfirmOpen(false)}
          maxWidth="460px"
        >
          <div className="status-modal-content">
            <p>
              Are you sure you want to {member.status === 'ACTIVE' ? 'deactivate' : 'reactivate'}{' '}
              <strong>{member.firstName} {member.lastName} ({member.membershipId})</strong>?
            </p>
            <div className="form-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setIsStatusConfirmOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className={`btn ${member.status === 'ACTIVE' ? 'btn-danger' : 'btn-primary'}`}
                onClick={handleToggleStatus}
              >
                Confirm {member.status === 'ACTIVE' ? 'Deactivation' : 'Reactivation'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
