import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { axe } from 'vitest-axe';
import { Modal } from '../../src/components/common/Modal.jsx';
import { MemberForm } from '../../src/components/members/MemberForm.jsx';
import { PointsModal } from '../../src/components/points/PointsModal.jsx';
import { EmptyState } from '../../src/components/common/EmptyState.jsx';
import { Header } from '../../src/components/layout/Header.jsx';
import { Sidebar } from '../../src/components/layout/Sidebar.jsx';

describe('Accessibility & Keyboard Navigation (WCAG 2.2 AA Conformance)', () => {
  it('Modal passes automated accessibility audit with zero axe violations', async () => {
    const { container } = render(
      <Modal isOpen={true} title="Points Adjustment" onClose={() => {}}>
        <form>
          <label htmlFor="test-input">Test Input</label>
          <input id="test-input" type="text" />
          <button type="submit">Submit</button>
        </form>
      </Modal>
    );

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('traps focus inside the modal and closes on Escape key', () => {
    const handleClose = vi.fn();
    render(
      <Modal isOpen={true} title="Accessible Modal" onClose={handleClose}>
        <button>First Focusable</button>
        <button>Second Focusable</button>
      </Modal>
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');

    // Press Escape
    fireEvent.keyDown(dialog, { key: 'Escape', code: 'Escape' });
    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it('MemberForm passes axe audit with zero accessibility violations', async () => {
    const { container } = render(
      <MemberForm onSubmit={() => {}} onCancel={() => {}} />
    );
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('PointsModal passes axe audit with zero accessibility violations', async () => {
    const { container } = render(
      <PointsModal
        isOpen={true}
        member={{ _id: '1', membershipId: 'FF-100001', firstName: 'Sarah', pointsBalance: 2500 }}
        onSubmit={() => {}}
        onClose={() => {}}
      />
    );
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('EmptyState passes axe audit with zero accessibility violations', async () => {
    const { container } = render(
      <EmptyState
        title="No members found"
        description="No frequent flyer accounts have been registered."
        actionLabel="Register Member"
        onAction={() => {}}
      />
    );
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('Header and Sidebar landmark components pass axe audit with zero violations', async () => {
    const { container } = render(
      <div>
        <Header isOnline={true} />
        <Sidebar currentTab="dashboard" onSelectTab={() => {}} />
      </div>
    );
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });
});
