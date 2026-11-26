import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MembersPage } from '../../src/pages/MembersPage.jsx';

describe('Page: MembersPage Search, Filtering & State Management', () => {
  const mockMembers = [
    {
      _id: '1',
      membershipId: 'FF-100001',
      firstName: 'Bruce',
      lastName: 'Wayne',
      email: 'bruce@wayne.com',
      phone: '+1-555-0101',
      tier: 'PLATINUM',
      status: 'ACTIVE',
      pointsBalance: 50000
    },
    {
      _id: '2',
      membershipId: 'FF-100002',
      firstName: 'Clark',
      lastName: 'Kent',
      email: 'clark@dailyplanet.com',
      phone: '+1-555-0102',
      tier: 'GOLD',
      status: 'INACTIVE',
      pointsBalance: 12000
    }
  ];

  it('renders search bar, tier/status filters, and displays members table', async () => {
    render(<MembersPage members={mockMembers} isLoading={false} />);

    expect(screen.getByPlaceholderText(/search by id, name, or email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/tier/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/status/i)).toBeInTheDocument();

    expect(screen.getByText('Bruce Wayne')).toBeInTheDocument();
    expect(screen.getByText('Clark Kent')).toBeInTheDocument();
  });

  it('filters member table by search query', async () => {
    render(<MembersPage members={mockMembers} isLoading={false} />);

    const searchInput = screen.getByPlaceholderText(/search by id, name, or email/i);
    fireEvent.change(searchInput, { target: { value: 'Bruce' } });

    await waitFor(() => {
      expect(screen.getByText('Bruce Wayne')).toBeInTheDocument();
      expect(screen.queryByText('Clark Kent')).not.toBeInTheDocument();
    });
  });

  it('shows friendly empty state when no members match filters', async () => {
    render(<MembersPage members={[]} isLoading={false} filterQuery="Nonexistent" />);

    expect(screen.getByText(/no members found/i)).toBeInTheDocument();
  });

  it('displays visible loading indicator during data fetching', () => {
    render(<MembersPage members={[]} isLoading={true} />);

    expect(screen.getByRole('status', { name: /loading members/i })).toBeInTheDocument();
  });

  it('displays user-friendly error message when API fails', () => {
    render(
      <MembersPage
        members={[]}
        isLoading={false}
        error="Unable to connect to airline member database. Please check your network."
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent(/unable to connect to airline member database/i);
  });
});
