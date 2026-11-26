import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import React from 'react';
import { App } from '../../src/App.jsx';
import { MemberForm } from '../../src/components/members/MemberForm.jsx';
import { PointsModal } from '../../src/components/points/PointsModal.jsx';
import { api } from '../../src/services/api.js';

vi.mock('../../src/services/api.js');

describe('Full-Stack Integration: Connectivity Resilience & Failure Scenarios', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.checkHealth.mockResolvedValue({ status: 'OK' });
    api.getDashboardStats.mockResolvedValue({
      success: true,
      data: {
        totalMembers: 1,
        activeMembers: 1,
        inactiveMembers: 0,
        totalPointsInCirculation: 1000,
        recentTransactions: []
      }
    });
    api.getMembers.mockResolvedValue({
      success: true,
      data: [],
      meta: { total: 0 }
    });
  });

  it('handles slow API responses: displays loading indicator, disables buttons, and prevents duplicate submissions on rapid clicks', async () => {
    let resolveApiCall;
    const pendingPromise = new Promise((resolve) => {
      resolveApiCall = resolve;
    });

    const mockSubmit = vi.fn().mockReturnValue(pendingPromise);

    render(<MemberForm onSubmit={mockSubmit} onCancel={() => {}} />);

    // Fill valid data
    fireEvent.change(screen.getByLabelText(/first name/i), { target: { value: 'Ellen' } });
    fireEvent.change(screen.getByLabelText(/last name/i), { target: { value: 'Ripley' } });
    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'ripley@nostromo.space' } });
    fireEvent.change(screen.getByLabelText(/phone/i), { target: { value: '+1-555-4242' } });

    const submitBtn = screen.getByRole('button', { name: /register member/i });

    // Click once
    fireEvent.click(submitBtn);

    // Verify loading indicator is displayed
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.getByText(/saving\.\.\./i)).toBeInTheDocument();
    expect(submitBtn).toBeDisabled();

    // Rapid second and third clicks during pending request
    fireEvent.click(submitBtn);
    fireEvent.click(submitBtn);

    // Should only be called ONCE
    expect(mockSubmit).toHaveBeenCalledTimes(1);

    // Resolve the slow API request
    await act(async () => {
      resolveApiCall({ success: true });
    });
  });

  it('handles request timeouts gracefully without crashing and displays friendly error', async () => {
    const timeoutError = new Error('Request timed out. Please check your connection.');
    timeoutError.status = 408;

    const mockSubmit = vi.fn().mockRejectedValue(timeoutError);

    render(<MemberForm onSubmit={mockSubmit} onCancel={() => {}} />);

    fireEvent.change(screen.getByLabelText(/first name/i), { target: { value: 'Arthur' } });
    fireEvent.change(screen.getByLabelText(/last name/i), { target: { value: 'Dent' } });
    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'arthur@earth.org' } });
    fireEvent.change(screen.getByLabelText(/phone/i), { target: { value: '+1-555-0042' } });

    const submitBtn = screen.getByRole('button', { name: /register member/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
      expect(screen.getByText(/request timed out\. please check your connection\./i)).toBeInTheDocument();
    });

    // Form inputs must remain preserved
    expect(screen.getByLabelText(/first name/i)).toHaveValue('Arthur');
    expect(screen.getByLabelText(/last name/i)).toHaveValue('Dent');
    expect(screen.getByLabelText(/email/i)).toHaveValue('arthur@earth.org');

    // Never shows false success message
    expect(screen.queryByText(/successfully registered/i)).toBeNull();
  });

  it('detects browser offline state and server unavailability in App shell and provides working retry', async () => {
    // Start with server health failing
    api.checkHealth.mockRejectedValue(new Error('Server unreachable'));

    render(<App />);

    // OfflineBanner should now be visible
    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
      expect(screen.getByText(/network disconnection detected or airline server unreachable/i)).toBeInTheDocument();
    });

    // Simulate clicking retry when network/server returns
    api.checkHealth.mockResolvedValue({ status: 'OK' });

    const retryBtn = screen.getByRole('button', { name: /retry connection/i });
    await act(async () => {
      fireEvent.click(retryBtn);
    });

    // Offline banner disappears
    await waitFor(() => {
      expect(screen.queryByText(/network disconnection detected or airline server unreachable/i)).toBeNull();
    });
  });

  it('preserves form values in PointsModal upon network failure and allows safe manual retry', async () => {
    const networkError = new Error('Database transaction connection lost. Server temporarily unavailable.');
    networkError.status = 503;

    const mockSubmit = vi
      .fn()
      .mockRejectedValueOnce(networkError)
      .mockResolvedValueOnce({ success: true });

    render(
      <PointsModal
        isOpen={true}
        member={{ _id: 'm1', membershipId: 'FF-111111', firstName: 'Luke', lastName: 'Skywalker', pointsBalance: 2000 }}
        onSubmit={mockSubmit}
        onClose={() => {}}
      />
    );

    fireEvent.change(screen.getByLabelText(/amount/i), { target: { value: '500' } });
    fireEvent.change(screen.getByLabelText(/reason/i), { target: { value: 'Customer service goodwill gesture' } });

    const submitBtn = screen.getByRole('button', { name: /submit adjustment/i });
    fireEvent.click(submitBtn);

    // Wait for failure
    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
      expect(screen.getByText(/database transaction connection lost/i)).toBeInTheDocument();
    });

    // Form data must be preserved!
    expect(screen.getByLabelText(/amount/i)).toHaveValue(500);
    expect(screen.getByLabelText(/reason/i)).toHaveValue('Customer service goodwill gesture');

    // Safe manual retry
    const retryBtn = screen.getByRole('button', { name: /retry/i });
    fireEvent.click(retryBtn);

    await waitFor(() => {
      expect(mockSubmit).toHaveBeenCalledTimes(2);
    });
  });

  it('sanitizes malicious XSS scripts from user inputs before state and API dispatch', async () => {
    const mockSubmit = vi.fn().mockResolvedValue({ success: true });

    render(<MemberForm onSubmit={mockSubmit} onCancel={() => {}} />);

    // Inject malicious XSS strings
    fireEvent.change(screen.getByLabelText(/first name/i), {
      target: { value: '<script>alert("xss")</script>Jane' }
    });
    fireEvent.change(screen.getByLabelText(/last name/i), {
      target: { value: 'Doe<img src="x" onerror="stealCookies()">' }
    });
    fireEvent.change(screen.getByLabelText(/email/i), {
      target: { value: 'jane.doe@airline.com' }
    });
    fireEvent.change(screen.getByLabelText(/phone/i), {
      target: { value: '+1-555-0199' }
    });

    const submitBtn = screen.getByRole('button', { name: /register member/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(mockSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          firstName: 'Jane',
          lastName: 'Doe',
          email: 'jane.doe@airline.com',
          phone: '+1-555-0199'
        })
      );
    });

    // Raw script tags and onerror attributes must not reach the API
    const submittedPayload = mockSubmit.mock.calls[0][0];
    expect(submittedPayload.firstName).not.toContain('<script>');
    expect(submittedPayload.lastName).not.toContain('onerror');
  });
});
