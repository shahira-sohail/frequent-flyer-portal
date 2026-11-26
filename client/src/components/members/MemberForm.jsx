import React, { useState, useRef } from 'react';
import { sanitizeInput } from '../../utils/sanitizer.js';
import './MemberForm.css';

export function MemberForm({ member = null, onSubmit, onCancel }) {
  const isEditing = Boolean(member && member._id);

  // Store UUID idempotency key across retries
  const idempotencyKeyRef = useRef(
    `reg-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`
  );

  const [formData, setFormData] = useState({
    firstName: member?.firstName || '',
    lastName: member?.lastName || '',
    email: member?.email || '',
    phone: member?.phone || '',
    tier: member?.tier || 'BRONZE',
    initialPoints: member?.initialPoints !== undefined ? String(member.initialPoints) : '0'
  });

  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const validate = () => {
    const errs = {};

    if (!formData.firstName.trim()) {
      errs.firstName = 'First name is required';
    }

    if (!formData.lastName.trim()) {
      errs.lastName = 'Last name is required';
    }

    if (!formData.email.trim()) {
      errs.email = 'Email address is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      errs.email = 'Please enter a valid email address';
    }

    if (!formData.phone.trim()) {
      errs.phone = 'Phone number is required';
    }

    if (!isEditing && formData.initialPoints !== '') {
      const pts = Number(formData.initialPoints);
      if (!Number.isInteger(pts) || pts < 0) {
        errs.initialPoints = 'Initial points must be a positive integer';
      } else if (pts > 100000) {
        errs.initialPoints = 'Initial points cannot exceed 100,000';
      }
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleChange = (field) => (e) => {
    const rawVal = e.target.value;
    const cleanVal = field === 'initialPoints' ? rawVal : sanitizeInput(rawVal);
    setFormData((prev) => ({ ...prev, [field]: cleanVal }));

    // Clear field error on change
    if (errors[field]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[field];
        return copy;
      });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');

    if (!validate()) return;

    setIsSubmitting(true);

    try {
      const payload = {
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        email: formData.email.trim().toLowerCase(),
        phone: formData.phone.trim(),
        tier: formData.tier,
        idempotencyKey: idempotencyKeyRef.current
      };

      if (!isEditing) {
        payload.initialPoints = Number(formData.initialPoints) || 0;
      }

      await onSubmit(payload);
    } catch (err) {
      // PRESERVE form data on failure - do not reset!
      setSubmitError(err.message || 'Submission failed. Please check connection and retry.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form className="member-form" onSubmit={handleSubmit} noValidate>
      {submitError && (
        <div className="form-error-banner" role="alert" aria-live="assertive">
          <span>{submitError}</span>
          <button
            type="button"
            className="btn btn-secondary form-retry-btn"
            onClick={handleSubmit}
            disabled={isSubmitting}
          >
            Retry Submission
          </button>
        </div>
      )}

      <div className="form-row">
        <div className="form-group">
          <label htmlFor="member-firstName" className="form-label">
            First Name <span className="required-star">*</span>
          </label>
          <input
            id="member-firstName"
            type="text"
            className={`form-input ${errors.firstName ? 'input-error' : ''}`}
            value={formData.firstName}
            onChange={handleChange('firstName')}
            aria-invalid={Boolean(errors.firstName)}
            aria-describedby={errors.firstName ? 'firstName-error' : undefined}
            disabled={isSubmitting}
            required
          />
          {errors.firstName && (
            <span id="firstName-error" className="field-error" role="alert">
              {errors.firstName}
            </span>
          )}
        </div>

        <div className="form-group">
          <label htmlFor="member-lastName" className="form-label">
            Last Name <span className="required-star">*</span>
          </label>
          <input
            id="member-lastName"
            type="text"
            className={`form-input ${errors.lastName ? 'input-error' : ''}`}
            value={formData.lastName}
            onChange={handleChange('lastName')}
            aria-invalid={Boolean(errors.lastName)}
            aria-describedby={errors.lastName ? 'lastName-error' : undefined}
            disabled={isSubmitting}
            required
          />
          {errors.lastName && (
            <span id="lastName-error" className="field-error" role="alert">
              {errors.lastName}
            </span>
          )}
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label htmlFor="member-email" className="form-label">
            Email <span className="required-star">*</span>
          </label>
          <input
            id="member-email"
            type="email"
            className={`form-input ${errors.email ? 'input-error' : ''}`}
            value={formData.email}
            onChange={handleChange('email')}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'email-error' : undefined}
            disabled={isSubmitting}
            required
          />
          {errors.email && (
            <span id="email-error" className="field-error" role="alert">
              {errors.email}
            </span>
          )}
        </div>

        <div className="form-group">
          <label htmlFor="member-phone" className="form-label">
            Phone <span className="required-star">*</span>
          </label>
          <input
            id="member-phone"
            type="tel"
            className={`form-input ${errors.phone ? 'input-error' : ''}`}
            value={formData.phone}
            onChange={handleChange('phone')}
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={errors.phone ? 'phone-error' : undefined}
            disabled={isSubmitting}
            required
          />
          {errors.phone && (
            <span id="phone-error" className="field-error" role="alert">
              {errors.phone}
            </span>
          )}
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label htmlFor="member-tier" className="form-label">
            Membership Tier
          </label>
          <select
            id="member-tier"
            className="form-select"
            value={formData.tier}
            onChange={handleChange('tier')}
            disabled={isSubmitting}
          >
            <option value="BRONZE">Bronze</option>
            <option value="SILVER">Silver</option>
            <option value="GOLD">Gold</option>
            <option value="PLATINUM">Platinum</option>
          </select>
        </div>

        {!isEditing && (
          <div className="form-group">
            <label htmlFor="member-initialPoints" className="form-label">
              Initial Points
            </label>
            <input
              id="member-initialPoints"
              type="number"
              step="1"
              min="0"
              max="100000"
              className={`form-input ${errors.initialPoints ? 'input-error' : ''}`}
              value={formData.initialPoints}
              onChange={handleChange('initialPoints')}
              aria-invalid={Boolean(errors.initialPoints)}
              aria-describedby={errors.initialPoints ? 'initialPoints-error' : undefined}
              disabled={isSubmitting}
            />
            {errors.initialPoints && (
              <span id="initialPoints-error" className="field-error" role="alert">
                {errors.initialPoints}
              </span>
            )}
          </div>
        )}
      </div>

      <div className="form-actions">
        {onCancel && (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onCancel}
            disabled={isSubmitting}
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          className="btn btn-primary"
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <span className="spinner-wrapper" role="status" aria-label="Loading">
              <span className="loading-spinner" />
              <span>Saving...</span>
            </span>
          ) : isEditing ? (
            'Update Member'
          ) : (
            'Register Member'
          )}
        </button>
      </div>
    </form>
  );
}
