import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { EmptyState } from '../../src/components/common/EmptyState.jsx';

describe('Unit: EmptyState Component', () => {
  it('renders title, description and friendly action button', () => {
    render(
      <EmptyState
        title="No frequent flyers found"
        description="Try adjusting your search terms or filters"
        actionLabel="Register Member"
        onAction={() => {}}
      />
    );

    expect(screen.getByRole('heading', { level: 3, name: /no frequent flyers found/i })).toBeInTheDocument();
    expect(screen.getByText(/try adjusting your search terms/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /register member/i })).toBeInTheDocument();
  });
});
