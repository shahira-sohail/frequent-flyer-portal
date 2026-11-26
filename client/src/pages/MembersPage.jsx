import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { api } from '../services/api.js';
import { MemberForm } from '../components/members/MemberForm.jsx';
import { PointsModal } from '../components/points/PointsModal.jsx';
import { Modal } from '../components/common/Modal.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { logAnalytics } from '../utils/analytics.js';
import './MembersPage.css';

export function MembersPage({
  members: propMembers,
  isLoading: propLoading,
  error: propError,
  filterQuery: propFilterQuery,
  onViewMember
}) {
  const isControlled = propMembers !== undefined;

  const [membersList, setMembersList] = useState(propMembers || []);
  const [isLoading, setIsLoading] = useState(propLoading || false);
  const [errorMessage, setErrorMessage] = useState(propError || '');

  const [searchTerm, setSearchTerm] = useState(propFilterQuery || '');
  const [tierFilter, setTierFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState(null);
  const [adjustingMember, setAdjustingMember] = useState(null);
  const [confirmStatusMember, setConfirmStatusMember] = useState(null);

  // Sync props when controlled
  useEffect(() => {
    if (propMembers !== undefined) setMembersList(propMembers);
    if (propLoading !== undefined) setIsLoading(propLoading);
    if (propError !== undefined) setErrorMessage(propError);
    if (propFilterQuery !== undefined) setSearchTerm(propFilterQuery);
  }, [propMembers, propLoading, propError, propFilterQuery]);

  // Fetch from API when uncontrolled
  const fetchMembers = useCallback(async () => {
    if (isControlled) return;
    setIsLoading(true);
    setErrorMessage('');
    try {
      const res = await api.getMembers({
        search: searchTerm,
        tier: tierFilter,
        status: statusFilter
      });
      setMembersList(res.data || []);
    } catch (err) {
      setErrorMessage(err.message || 'Unable to connect to airline member database. Please check your network.');
    } finally {
      setIsLoading(false);
    }
  }, [isControlled, searchTerm, tierFilter, statusFilter]);

  useEffect(() => {
    if (!isControlled) {
      const timer = setTimeout(() => {
        fetchMembers();
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [fetchMembers, isControlled]);

  // Client-side filtering when controlled
  const displayedMembers = useMemo(() => {
    if (!isControlled) return membersList;

    return membersList.filter((m) => {
      const matchesSearch =
        !searchTerm ||
        m.membershipId?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        `${m.firstName} ${m.lastName}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
        m.email?.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesTier = tierFilter === 'ALL' || m.tier === tierFilter;
      const matchesStatus = statusFilter === 'ALL' || m.status === statusFilter;

      return matchesSearch && matchesTier && matchesStatus;
    });
  }, [membersList, searchTerm, tierFilter, statusFilter, isControlled]);

  const handleRegisterMember = async (payload) => {
    await api.createMember(payload);
    logAnalytics('Member Registered');
    setIsAddModalOpen(false);
    fetchMembers();
  };

  const handleUpdateMember = async (payload) => {
    if (!editingMember) return;
    await api.updateMember(editingMember._id, payload);
    logAnalytics('Member Updated');
    setEditingMember(null);
    fetchMembers();
  };

  const handlePointsAdjustment = async (payload) => {
    if (!adjustingMember) return;
    await api.createTransaction(adjustingMember._id, payload);
    logAnalytics('Points Adjusted');
    setAdjustingMember(null);
    fetchMembers();
  };

  const handleStatusToggle = async () => {
    if (!confirmStatusMember) return;
    const newStatus = confirmStatusMember.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await api.updateMemberStatus(confirmStatusMember._id, newStatus);
      logAnalytics('Member Status Toggled');
      setConfirmStatusMember(null);
      fetchMembers();
    } catch (err) {
      setErrorMessage(`Failed to update status: ${err.message}`);
      setConfirmStatusMember(null);
    }
  };

  return (
    <div className="members-page">
      <div className="members-page-header">
        <div>
          <h1 className="page-title">Frequent Flyer Members</h1>
          <p className="page-subtitle">Manage frequent flyer accounts, search directory, and perform points operations.</p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setIsAddModalOpen(true)}
        >
          + Register Member
        </button>
      </div>

      {errorMessage && (
        <div className="alert-banner alert-error" role="alert">
          <span>{errorMessage}</span>
          {!isControlled && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={fetchMembers}>
              Retry
            </button>
          )}
        </div>
      )}

      {/* Search and Filters Bar */}
      <div className="filters-bar" role="search" aria-label="Members Directory Filters">
        <div className="search-input-wrapper">
          <label htmlFor="member-search" className="visually-hidden">
            Search by ID, name, or email
          </label>
          <input
            id="member-search"
            type="search"
            className="form-input search-input"
            placeholder="Search by ID, name, or email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="filter-select-wrapper">
          <label htmlFor="tier-filter" className="filter-label">
            Tier:
          </label>
          <select
            id="tier-filter"
            className="form-select filter-select"
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value)}
          >
            <option value="ALL">All Tiers</option>
            <option value="BRONZE">Bronze</option>
            <option value="SILVER">Silver</option>
            <option value="GOLD">Gold</option>
            <option value="PLATINUM">Platinum</option>
          </select>
        </div>

        <div className="filter-select-wrapper">
          <label htmlFor="status-filter" className="filter-label">
            Status:
          </label>
          <select
            id="status-filter"
            className="form-select filter-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </div>

        {(searchTerm || tierFilter !== 'ALL' || statusFilter !== 'ALL') && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              setSearchTerm('');
              setTierFilter('ALL');
              setStatusFilter('ALL');
            }}
          >
            Clear Filters
          </button>
        )}
      </div>

      {/* Main Table / State Display */}
      {isLoading ? (
        <div className="loading-state-wrapper" role="status" aria-label="Loading members">
          <div className="loading-spinner large" />
          <p>Loading members directory...</p>
        </div>
      ) : displayedMembers.length === 0 ? (
        <EmptyState
          title="No members found"
          description={
            searchTerm || tierFilter !== 'ALL' || statusFilter !== 'ALL'
              ? 'No members match your active search or filter criteria. Try clearing filters.'
              : 'There are no frequent flyer members registered in the portal yet.'
          }
          actionLabel={searchTerm ? 'Clear Filters' : 'Register Member'}
          onAction={() => {
            if (searchTerm) {
              setSearchTerm('');
              setTierFilter('ALL');
              setStatusFilter('ALL');
            } else {
              setIsAddModalOpen(true);
            }
          }}
        />
      ) : (
        <div className="table-responsive">
          <table className="data-table" aria-label="Frequent Flyer Members">
            <thead>
              <tr>
                <th scope="col">Membership ID</th>
                <th scope="col">Name</th>
                <th scope="col">Email</th>
                <th scope="col">Phone</th>
                <th scope="col">Tier</th>
                <th scope="col">Points Balance</th>
                <th scope="col">Status</th>
                <th scope="col" className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {displayedMembers.map((member) => (
                <tr key={member._id || member.membershipId}>
                  <td className="font-mono font-medium">{member.membershipId}</td>
                  <td className="font-medium">
                    {onViewMember ? (
                      <button
                        type="button"
                        className="link-button"
                        onClick={() => onViewMember(member)}
                      >
                        {member.firstName} {member.lastName}
                      </button>
                    ) : (
                      `${member.firstName} ${member.lastName}`
                    )}
                  </td>
                  <td>{member.email}</td>
                  <td>{member.phone}</td>
                  <td>
                    <span className={`badge badge-tier badge-${member.tier?.toLowerCase()}`}>
                      {member.tier}
                    </span>
                  </td>
                  <td className="font-bold">
                    {(member.pointsBalance || 0).toLocaleString()} pts
                  </td>
                  <td>
                    <span className={`badge badge-status badge-${member.status?.toLowerCase()}`}>
                      {member.status}
                    </span>
                  </td>
                  <td className="text-right table-actions">
                    <button
                      type="button"
                      className="btn btn-secondary btn-xs"
                      onClick={() => setAdjustingMember(member)}
                      disabled={member.status === 'INACTIVE'}
                      title={member.status === 'INACTIVE' ? 'Reactivate member to adjust points' : 'Adjust Points'}
                    >
                      Adjust Points
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-xs"
                      onClick={() => setEditingMember(member)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className={`btn btn-xs ${member.status === 'ACTIVE' ? 'btn-danger' : 'btn-secondary'}`}
                      onClick={() => setConfirmStatusMember(member)}
                    >
                      {member.status === 'ACTIVE' ? 'Deactivate' : 'Reactivate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add Member Modal */}
      {isAddModalOpen && (
        <Modal
          isOpen={isAddModalOpen}
          title="Register New Frequent Flyer Member"
          onClose={() => setIsAddModalOpen(false)}
        >
          <MemberForm
            onSubmit={handleRegisterMember}
            onCancel={() => setIsAddModalOpen(false)}
          />
        </Modal>
      )}

      {/* Edit Member Modal */}
      {editingMember && (
        <Modal
          isOpen={Boolean(editingMember)}
          title={`Edit Member: ${editingMember.firstName} ${editingMember.lastName} (${editingMember.membershipId})`}
          onClose={() => setEditingMember(null)}
        >
          <MemberForm
            member={editingMember}
            onSubmit={handleUpdateMember}
            onCancel={() => setEditingMember(null)}
          />
        </Modal>
      )}

      {/* Adjust Points Modal */}
      {adjustingMember && (
        <PointsModal
          isOpen={Boolean(adjustingMember)}
          member={adjustingMember}
          onSubmit={handlePointsAdjustment}
          onClose={() => setAdjustingMember(null)}
        />
      )}

      {/* Status Toggle Confirmation Modal */}
      {confirmStatusMember && (
        <Modal
          isOpen={Boolean(confirmStatusMember)}
          title={confirmStatusMember.status === 'ACTIVE' ? 'Deactivate Member' : 'Reactivate Member'}
          onClose={() => setConfirmStatusMember(null)}
          maxWidth="460px"
        >
          <div className="status-modal-content">
            <p>
              Are you sure you want to {confirmStatusMember.status === 'ACTIVE' ? 'deactivate' : 'reactivate'}{' '}
              <strong>
                {confirmStatusMember.firstName} {confirmStatusMember.lastName} ({confirmStatusMember.membershipId})
              </strong>
              ?
            </p>
            {confirmStatusMember.status === 'ACTIVE' ? (
              <p className="status-warning-text">
                Deactivated members cannot have points credited or debited until reactivated. Historical records are preserved.
              </p>
            ) : (
              <p className="status-info-text">
                Reactivating this profile will immediately re-enable points operations.
              </p>
            )}
            <div className="form-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setConfirmStatusMember(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className={`btn ${confirmStatusMember.status === 'ACTIVE' ? 'btn-danger' : 'btn-primary'}`}
                onClick={handleStatusToggle}
              >
                Confirm {confirmStatusMember.status === 'ACTIVE' ? 'Deactivation' : 'Reactivation'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
