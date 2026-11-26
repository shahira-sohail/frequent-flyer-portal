import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemberForm } from '../../src/components/members/MemberForm.jsx';

describe('Unit & Interaction: MemberForm Component', () => {
  it('validates required fields and highlights invalid fields in red (aria-invalid=true)', async () => {
    const handleSubmit = vi.fn();
    render(<MemberForm onSubmit={handleSubmit} onCancel={() => {}} />);

    const submitBtn = screen.getByRole('button', { name: /create member|register/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      const firstNameInput = screen.getByLabelText(/first name/i);
      expect(firstNameInput).toHaveAttribute('aria-invalid', 'true');
      expect(firstNameInput).toHaveClass('input-error');

      const emailInput = screen.getByLabelText(/email/i);
      expect(emailInput).toHaveAttribute('aria-invalid', 'true');

      const phoneInput = screen.getByLabelText(/phone/i);
      expect(phoneInput).toHaveAttribute('aria-invalid', 'true');
    });

    expect(handleSubmit).not.toHaveBeenCalled();
  });

  it('rejects initialPoints above 100,000 or negative and highlights field in red', async () => {
    render(<MemberForm onSubmit={() => {}} onCancel={() => {}} />);

    const pointsInput = screen.getByLabelText(/initial points/i);
    fireEvent.change(pointsInput, { target: { value: '150000' } });

    const submitBtn = screen.getByRole('button', { name: /create member|register/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(pointsInput).toHaveAttribute('aria-invalid', 'true');
      expect(screen.getByText(/cannot exceed 100,000/i)).toBeInTheDocument();
    });
  });

  it('preserves form input values when network request fails (Form Data Preservation)', async () => {
    const failingSubmit = vi.fn().mockRejectedValue(new Error('Network error'));
    render(<MemberForm onSubmit={failingSubmit} onCancel={() => {}} />);

    const firstNameInput = screen.getByLabelText(/first name/i);
    const lastNameInput = screen.getByLabelText(/last name/i);
    const emailInput = screen.getByLabelText(/email/i);
    const phoneInput = screen.getByLabelText(/phone/i);

    fireEvent.change(firstNameInput, { target: { value: 'Diana' } });
    fireEvent.change(lastNameInput, { target: { value: 'Prince' } });
    fireEvent.change(emailInput, { target: { value: 'diana@amazon.com' } });
    fireEvent.change(phoneInput, { target: { value: '+1-555-0987' } });

    const submitBtn = screen.getByRole('button', { name: /create member|register/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText(/network error|submission failed/i)).toBeInTheDocument();
    });

    // Inputs must NOT be cleared on failure
    expect(firstNameInput).toHaveValue('Diana');
    expect(lastNameInput).toHaveValue('Prince');
    expect(emailInput).toHaveValue('diana@amazon.com');
    expect(phoneInput).toHaveValue('+1-555-0987');
  });

  it('disables submit button and shows loading spinner during submission to prevent duplicate clicks', async () => {
    let resolvePromise;
    const slowSubmit = vi.fn().mockImplementation(() => new Promise((res) => { resolvePromise = res; }));

    render(<MemberForm onSubmit={slowSubmit} onCancel={() => {}} />);

    fireEvent.change(screen.getByLabelText(/first name/i), { target: { value: 'Bruce' } });
    fireEvent.change(screen.getByLabelText(/last name/i), { target: { value: 'Wayne' } });
    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'bruce@wayne.com' } });
    fireEvent.change(screen.getByLabelText(/phone/i), { target: { value: '+1-555-0100' } });

    const submitBtn = screen.getByRole('button', { name: /create member|register/i });
    fireEvent.click(submitBtn);

    expect(submitBtn).toBeDisabled();
    expect(screen.getByRole('status')).toBeInTheDocument(); // Loading spinner

    resolvePromise();
  });
});
