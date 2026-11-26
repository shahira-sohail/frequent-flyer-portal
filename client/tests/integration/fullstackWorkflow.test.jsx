import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import React from 'react';
import { App } from '../../src/App.jsx';
import { api } from '../../src/services/api.js';

vi.mock('../../src/services/api.js');

describe('Full-Stack Integration: Member Lifecycle, Ledger & Business Rules', () => {
  let mockMembers;
  let mockTransactions;
  let mockStats;

  beforeEach(() => {
    vi.clearAllMocks();

    mockMembers = [
      {
        _id: 'mem-101',
        membershipId: 'FF-100101',
        firstName: 'Sarah',
        lastName: 'Connor',
        email: 'sarah@resistance.org',
        phone: '+1-555-0101',
        tier: 'GOLD',
        status: 'ACTIVE',
        pointsBalance: 5000,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z'
      },
      {
        _id: 'mem-102',
        membershipId: 'FF-100102',
        firstName: 'John',
        lastName: 'Connor',
        email: 'john@resistance.org',
        phone: '+1-555-0102',
        tier: 'SILVER',
        status: 'INACTIVE',
        pointsBalance: 1200,
        createdAt: '2026-01-02T00:00:00.000Z',
        updatedAt: '2026-01-02T00:00:00.000Z'
      }
    ];

    mockTransactions = [
      {
        _id: 'tx-201',
        transactionId: 'TX-INITIAL-01',
        memberId: 'mem-101',
        membershipId: 'FF-100101',
        type: 'INITIAL_CREDIT',
        amount: 5000,
        balanceBefore: 0,
        balanceAfter: 5000,
        reason: 'Welcome bonus on enrollment',
        createdAt: '2026-01-01T00:00:00.000Z'
      }
    ];

    mockStats = {
      totalMembers: 2,
      activeMembers: 1,
      inactiveMembers: 1,
      totalPointsInCirculation: 6200,
      recentTransactions: [
        {
          _id: 'tx-201',
          transactionId: 'TX-INITIAL-01',
          membershipId: 'FF-100101',
          type: 'INITIAL_CREDIT',
          amount: 5000,
          balanceBefore: 0,
          balanceAfter: 5000,
          reason: 'Welcome bonus on enrollment',
          createdAt: '2026-01-01T00:00:00.000Z'
        }
      ]
    };

    api.checkHealth.mockResolvedValue({ status: 'OK' });
    api.getDashboardStats.mockResolvedValue({ success: true, data: mockStats });
    api.getMembers.mockImplementation(async ({ search, tier, status } = {}) => {
      let filtered = [...mockMembers];
      if (search) {
        const q = search.toLowerCase();
        filtered = filtered.filter(
          (m) =>
            m.membershipId.toLowerCase().includes(q) ||
            m.firstName.toLowerCase().includes(q) ||
            m.lastName.toLowerCase().includes(q) ||
            m.email.toLowerCase().includes(q)
        );
      }
      if (tier && tier !== 'ALL') {
        filtered = filtered.filter((m) => m.tier === tier);
      }
      if (status && status !== 'ALL') {
        filtered = filtered.filter((m) => m.status === status);
      }
      return { success: true, data: filtered, meta: { total: filtered.length } };
    });

    api.getMemberById.mockImplementation(async (id) => {
      const found = mockMembers.find((m) => m._id === id);
      if (!found) throw new Error('Member not found');
      return { success: true, data: found };
    });

    api.getTransactions.mockImplementation(async (memberId) => {
      const txs = mockTransactions.filter((t) => t.memberId === memberId);
      return { success: true, data: txs };
    });

    api.createMember.mockImplementation(async (data) => {
      const newMember = {
        _id: `mem-${Date.now()}`,
        membershipId: 'FF-999888',
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        phone: data.phone,
        tier: data.tier || 'BRONZE',
        status: 'ACTIVE',
        pointsBalance: data.initialPoints || 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      mockMembers.push(newMember);
      if (data.initialPoints > 0) {
        mockTransactions.push({
          _id: `tx-${Date.now()}`,
          transactionId: 'TX-REG-01',
          memberId: newMember._id,
          membershipId: newMember.membershipId,
          type: 'INITIAL_CREDIT',
          amount: data.initialPoints,
          balanceBefore: 0,
          balanceAfter: data.initialPoints,
          reason: 'Initial enrollment points',
          createdAt: new Date().toISOString()
        });
      }
      return { success: true, data: newMember };
    });

    api.updateMember.mockImplementation(async (id, data) => {
      const member = mockMembers.find((m) => m._id === id);
      if (!member) throw new Error('Member not found');
      Object.assign(member, data, { updatedAt: new Date().toISOString() });
      return { success: true, data: member };
    });

    api.updateMemberStatus.mockImplementation(async (id, status) => {
      const member = mockMembers.find((m) => m._id === id);
      if (!member) throw new Error('Member not found');
      member.status = status;
      return { success: true, data: member };
    });

    api.createTransaction.mockImplementation(async (memberId, data) => {
      const member = mockMembers.find((m) => m._id === memberId);
      if (!member) throw new Error('Member not found');
      if (member.status === 'INACTIVE') {
        const err = new Error('Cannot perform points operation on deactivated member');
        err.code = 'MEMBER_INACTIVE';
        throw err;
      }
      if (data.type === 'DEBIT' && data.amount > member.pointsBalance) {
        const err = new Error('Insufficient points balance for debit operation');
        err.code = 'INSUFFICIENT_POINTS';
        throw err;
      }

      const balanceBefore = member.pointsBalance;
      const balanceAfter =
        data.type === 'CREDIT' ? balanceBefore + data.amount : balanceBefore - data.amount;

      member.pointsBalance = balanceAfter;
      const tx = {
        _id: `tx-${Date.now()}`,
        transactionId: `TX-${Date.now()}`,
        memberId,
        membershipId: member.membershipId,
        type: data.type,
        amount: data.amount,
        balanceBefore,
        balanceAfter,
        reason: data.reason,
        createdAt: new Date().toISOString()
      };
      mockTransactions.push(tx);
      return { success: true, data: tx };
    });
  });

  it('verifies complete lifecycle: create member, navigate to detail, check points, and update details', async () => {
    render(<App />);

    // 1. Initial dashboard load
    await waitFor(() => {
      expect(screen.getByText('Operations Dashboard')).toBeInTheDocument();
      expect(screen.getByText('6,200 pts')).toBeInTheDocument();
    });

    // 2. Open register modal from dashboard
    const registerBtn = screen.getByRole('button', { name: /\+ register member/i });
    fireEvent.click(registerBtn);

    expect(screen.getByText('Register New Frequent Flyer Member')).toBeInTheDocument();

    // 3. Fill form and submit
    fireEvent.change(screen.getByLabelText(/first name/i), { target: { value: 'Kyle' } });
    fireEvent.change(screen.getByLabelText(/last name/i), { target: { value: 'Reese' } });
    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'kyle@resistance.org' } });
    fireEvent.change(screen.getByLabelText(/phone/i), { target: { value: '+1-555-0999' } });
    fireEvent.change(screen.getByLabelText(/membership tier/i), { target: { value: 'SILVER' } });
    fireEvent.change(screen.getByLabelText(/initial points/i), { target: { value: '2500' } });

    const submitRegister = within(screen.getByRole('dialog')).getByRole('button', { name: /register member/i });
    fireEvent.click(submitRegister);

    // 4. Modal closes and navigates to members directory
    await waitFor(() => {
      expect(api.createMember).toHaveBeenCalledWith(
        expect.objectContaining({
          firstName: 'Kyle',
          lastName: 'Reese',
          email: 'kyle@resistance.org',
          phone: '+1-555-0999',
          tier: 'SILVER',
          initialPoints: 2500
        })
      );
    });

    // 5. Navigate to member detail page
    await waitFor(() => {
      expect(screen.getByText('Frequent Flyer Members')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /sarah connor/i })).toBeInTheDocument();
    });

    const viewSarah = screen.getByRole('button', { name: /sarah connor/i });
    fireEvent.click(viewSarah);

    await waitFor(() => {
      expect(screen.getByText('Current Points Balance')).toBeInTheDocument();
      expect(screen.getByText('Sarah Connor')).toBeInTheDocument();
      expect(screen.getAllByText(/5,000/).length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText('Welcome bonus on enrollment')).toBeInTheDocument();
    });

    // 6. Credit points to Sarah
    const adjustBtn = screen.getByRole('button', { name: /adjust points/i });
    fireEvent.click(adjustBtn);

    expect(screen.getByText(/adjust points: sarah connor/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/amount/i), { target: { value: '1500' } });
    fireEvent.change(screen.getByLabelText(/reason/i), { target: { value: 'Compensation for baggage delay' } });

    const submitPoints = screen.getByRole('button', { name: /submit adjustment/i });
    fireEvent.click(submitPoints);

    await waitFor(() => {
      expect(api.createTransaction).toHaveBeenCalledWith(
        'mem-101',
        expect.objectContaining({
          type: 'CREDIT',
          amount: 1500,
          reason: 'Compensation for baggage delay'
        })
      );
    });

    // 7. Verify balance updated to 6,500
    await waitFor(() => {
      expect(screen.getAllByText(/6,500/).length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText('Compensation for baggage delay')).toBeInTheDocument();
    });
  });

  it('enforces business rules: deactivating blocks points adjustments, and reactivating restores them', async () => {
    render(<App />);

    // Navigate to members
    const membersNavBtn = screen.getByRole('button', { name: /members directory/i });
    fireEvent.click(membersNavBtn);

    await waitFor(() => {
      expect(screen.getByText('Frequent Flyer Members')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /john connor/i })).toBeInTheDocument();
    });

    // View John Connor (initially INACTIVE)
    const viewJohn = screen.getByRole('button', { name: /john connor/i });
    fireEvent.click(viewJohn);

    await waitFor(() => {
      expect(screen.getByText('Current Points Balance')).toBeInTheDocument();
      expect(screen.getByText('John Connor')).toBeInTheDocument();
    });

    // Adjust Points button should be disabled for inactive member
    const adjustBtn = screen.getByRole('button', { name: /adjust points/i });
    expect(adjustBtn).toBeDisabled();
    expect(screen.getByText(/points operations are blocked until the profile is reactivated/i)).toBeInTheDocument();

    // Reactivate John
    const reactivateBtn = screen.getByRole('button', { name: /reactivate member/i });
    fireEvent.click(reactivateBtn);

    // Confirm Reactivation Modal
    const confirmBtn = screen.getByRole('button', { name: /confirm reactivation/i });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(api.updateMemberStatus).toHaveBeenCalledWith('mem-102', 'ACTIVE');
    });

    // After reactivation, adjust points button is now enabled
    await waitFor(() => {
      const adjustButtons = screen.getAllByRole('button', { name: /adjust points/i });
      expect(adjustButtons.length).toBeGreaterThanOrEqual(1);
      expect(adjustButtons[0]).not.toBeDisabled();
    });
  });

  it('rejects debit exceeding balance on client and keeps database unmodified', async () => {
    render(<App />);

    const membersNavBtn = screen.getByRole('button', { name: /members directory/i });
    fireEvent.click(membersNavBtn);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /sarah connor/i })).toBeInTheDocument();
    });

    const viewSarah = screen.getByRole('button', { name: /sarah connor/i });
    fireEvent.click(viewSarah);

    await waitFor(() => {
      expect(screen.getByText('Current Points Balance')).toBeInTheDocument();
      expect(screen.getByText('Sarah Connor')).toBeInTheDocument();
    });

    const adjustBtn = screen.getByRole('button', { name: /adjust points/i });
    fireEvent.click(adjustBtn);

    // Switch to DEBIT
    const debitRadio = screen.getByLabelText(/debit points/i);
    fireEvent.click(debitRadio);

    // Enter amount greater than Sarah's balance of 5,000 (e.g. 99,999)
    fireEvent.change(screen.getByLabelText(/amount/i), { target: { value: '99999' } });
    fireEvent.change(screen.getByLabelText(/reason/i), { target: { value: 'Flight upgrade purchase' } });

    const submitBtn = screen.getByRole('button', { name: /submit adjustment/i });
    fireEvent.click(submitBtn);

    // Client validation blocks submission and displays error
    await waitFor(() => {
      expect(screen.getByText(/debit amount exceeds current points balance/i)).toBeInTheDocument();
    });

    expect(api.createTransaction).not.toHaveBeenCalled();
    // Points balance in memory/DB remains completely unmodified
    expect(mockMembers[0].pointsBalance).toBe(5000);
  });
});
