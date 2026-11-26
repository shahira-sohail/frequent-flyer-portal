import React, { useState, useRef } from 'react';
import { Modal } from '../common/Modal.jsx';
import { sanitizeInput } from '../../utils/sanitizer.js';
import './PointsModal.css';

export function PointsModal({ isOpen, member, onSubmit, onClose }) {
  const [type, setType] = useState('CREDIT');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  // Stable UUID idempotency key across failed attempts
  const idempotencyKeyRef = useRef(
    `pts-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`
  );

  const currentBalance = member?.pointsBalance || 0;

  const validate = (currentType = type, currentAmount = amount, currentReason = reason) => {
    const errs = {};
    const parsedAmount = Number(currentAmount);

    if (!currentAmount || !Number.isInteger(parsedAmount) || parsedAmount <= 0) {
      errs.amount = 'Amount must be a positive integer greater than zero';
    } else if (currentType === 'DEBIT' && parsedAmount > currentBalance) {
      errs.amount = `Debit amount exceeds current points balance of ${currentBalance}`;
    }

    const cleanReason = sanitizeInput(currentReason);
    if (!cleanReason || cleanReason.length < 5) {
      errs.reason = 'Reason must be at least 5 characters';
    } else if (cleanReason.length > 200) {
      errs.reason = 'Reason cannot exceed 200 characters';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleTypeChange = (newType) => {
    setType(newType);
    if (amount) {
      validate(newType, amount, reason);
    }
  };

  const handleAmountChange = (e) => {
    const val = e.target.value;
    setAmount(val);
    validate(type, val, reason);
  };

  const handleReasonChange = (e) => {
    const val = e.target.value;
    setReason(val);
    validate(type, amount, val);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');

    if (!validate()) return;

    setIsSubmitting(true);

    try {
      await onSubmit({
        type,
        amount: Number(amount),
        reason: sanitizeInput(reason),
        idempotencyKey: idempotencyKeyRef.current
      });
      // Reset only upon success
      setAmount('');
      setReason('');
      setErrors({});
      onClose();
    } catch (err) {
      // PRESERVE amount and reason on failure!
      setSubmitError(err.message || 'Points adjustment failed. Please retry.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      title={`Adjust Points: ${member?.firstName || ''} ${member?.lastName || ''} (${member?.membershipId || ''})`}
      onClose={onClose}
    >
      <form className="points-form" onSubmit={handleSubmit} noValidate>
        {submitError && (
          <div className="form-error-banner" role="alert" aria-live="assertive">
            <span>{submitError}</span>
            <button
              type="button"
              className="btn btn-secondary form-retry-btn"
              onClick={handleSubmit}
              disabled={isSubmitting}
            >
              Retry
            </button>
          </div>
        )}

        <div className="balance-info-callout">
          <span className="balance-label">Current Points Balance:</span>
          <span className="balance-number">{currentBalance.toLocaleString()} pts</span>
        </div>

        <div className="form-group">
          <label className="form-label">Transaction Type</label>
          <div className="type-toggle-group" role="radiogroup" aria-label="Transaction Type">
            <label className={`type-toggle-label ${type === 'CREDIT' ? 'active' : ''}`}>
              <input
                type="radio"
                name="type"
                value="CREDIT"
                checked={type === 'CREDIT'}
                onChange={() => handleTypeChange('CREDIT')}
                disabled={isSubmitting}
              />
              Credit Points (+)
            </label>
            <label className={`type-toggle-label ${type === 'DEBIT' ? 'active' : ''}`}>
              <input
                type="radio"
                name="type"
                value="DEBIT"
                checked={type === 'DEBIT'}
                onChange={() => handleTypeChange('DEBIT')}
                disabled={isSubmitting}
              />
              Debit Points (-)
            </label>
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="points-amount" className="form-label">
            Amount (pts) <span className="required-star">*</span>
          </label>
          <input
            id="points-amount"
            type="number"
            step="1"
            min="1"
            className={`form-input ${errors.amount ? 'input-error' : ''}`}
            value={amount}
            onChange={handleAmountChange}
            aria-invalid={Boolean(errors.amount)}
            aria-describedby={errors.amount ? 'amount-error' : undefined}
            disabled={isSubmitting}
            required
          />
          {errors.amount && (
            <span id="amount-error" className="field-error" role="alert">
              {errors.amount}
            </span>
          )}
        </div>

        <div className="form-group">
          <label htmlFor="points-reason" className="form-label">
            Reason (mandatory, 5-200 characters) <span className="required-star">*</span>
          </label>
          <textarea
            id="points-reason"
            rows="3"
            className={`form-textarea ${errors.reason ? 'input-error' : ''}`}
            value={reason}
            onChange={handleReasonChange}
            aria-invalid={Boolean(errors.reason)}
            aria-describedby={errors.reason ? 'reason-error' : undefined}
            disabled={isSubmitting}
            placeholder="e.g. Flight delay compensation, Goodwill voucher, etc."
            required
          />
          {errors.reason && (
            <span id="reason-error" className="field-error" role="alert">
              {errors.reason}
            </span>
          )}
        </div>

        <div className="form-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <span className="spinner-wrapper" role="status" aria-label="Loading">
                <span className="loading-spinner" />
                <span>Adjusting...</span>
              </span>
            ) : (
              'Submit Adjustment'
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
}
