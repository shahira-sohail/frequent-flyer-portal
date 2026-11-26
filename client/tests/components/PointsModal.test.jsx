import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { PointsModal } from '../../src/components/points/PointsModal.jsx';

describe('Unit & Interaction: PointsModal Component', () => {
  const mockMember = {
    _id: 'm123',
    membershipId: 'FF-123456',
    firstName: 'Barry',
    lastName: 'Allen',
    pointsBalance: 400,
    status: 'ACTIVE'
  };

  it('validates mandatory reason (minimum 5 characters) and displays red validation state', async () => {
    const handleSubmit = vi.fn();
    render(
      <PointsModal
        isOpen={true}
        member={mockMember}
        onSubmit={handleSubmit}
        onClose={() => {}}
      />
    );

    const amountInput = screen.getByLabelText(/amount/i);
    const reasonInput = screen.getByLabelText(/reason/i);
    const submitBtn = screen.getByRole('button', { name: /submit|adjust points/i });

    fireEvent.change(amountInput, { target: { value: '100' } });
    fireEvent.change(reasonInput, { target: { value: 'Bad' } }); // < 5 chars
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(reasonInput).toHaveAttribute('aria-invalid', 'true');
      expect(screen.getByText(/at least 5 characters/i)).toBeInTheDocument();
    });

    expect(handleSubmit).not.toHaveBeenCalled();
  });

  it('highlights debit amount in red immediately when amount exceeds current balance', async () => {
    render(
      <PointsModal
        isOpen={true}
        member={mockMember}
        onSubmit={() => {}}
        onClose={() => {}}
      />
    );

    // Switch to Debit
    const debitTab = screen.getByRole('radio', { name: /debit/i }) || screen.getByText(/debit/i);
    fireEvent.click(debitTab);

    const amountInput = screen.getByLabelText(/amount/i);
    fireEvent.change(amountInput, { target: { value: '500' } }); // Member balance is 400

    await waitFor(() => {
      expect(amountInput).toHaveAttribute('aria-invalid', 'true');
      expect(screen.getByText(/exceeds current points balance/i)).toBeInTheDocument();
    });
  });

  it('disables submit button and shows loading spinner during submission', async () => {
    let resolvePromise;
    const slowSubmit = vi.fn().mockImplementation(() => new Promise((res) => { resolvePromise = res; }));

    render(
      <PointsModal
        isOpen={true}
        member={mockMember}
        onSubmit={slowSubmit}
        onClose={() => {}}
      />
    );

    const amountInput = screen.getByLabelText(/amount/i);
    const reasonInput = screen.getByLabelText(/reason/i);

    fireEvent.change(amountInput, { target: { value: '50' } });
    fireEvent.change(reasonInput, { target: { value: 'Customer service goodwill' } });

    const submitBtn = screen.getByRole('button', { name: /submit|adjust points/i });
    fireEvent.click(submitBtn);

    expect(submitBtn).toBeDisabled();
    expect(screen.getByRole('status')).toBeInTheDocument();

    resolvePromise();
  });

  it('preserves entered amount and reason if points request fails over network', async () => {
    const failingSubmit = vi.fn().mockRejectedValue(new Error('Server error'));

    render(
      <PointsModal
        isOpen={true}
        member={mockMember}
        onSubmit={failingSubmit}
        onClose={() => {}}
      />
    );

    const amountInput = screen.getByLabelText(/amount/i);
    const reasonInput = screen.getByLabelText(/reason/i);

    fireEvent.change(amountInput, { target: { value: '150' } });
    fireEvent.change(reasonInput, { target: { value: 'In-flight entertainment breakdown' } });

    const submitBtn = screen.getByRole('button', { name: /submit|adjust points/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText(/server error|failed/i)).toBeInTheDocument();
    });

    // Form inputs must remain preserved
    expect(amountInput).toHaveValue(150);
    expect(reasonInput).toHaveValue('In-flight entertainment breakdown');
  });
});
