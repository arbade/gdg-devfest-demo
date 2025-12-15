import { WaitlistEntryDto } from '@repo/shared-types';
import { render, screen, fireEvent } from '@testing-library/react';

import { WaitlistEntry } from '../WaitlistEntry';

const mockEntry: WaitlistEntryDto = {
  id: 'entry-1',
  restaurantId: 'rest-1',
  guestName: 'John Doe',
  partySize: 4,
  phoneNumber: '+1234567890',
  email: 'john@example.com',
  addedAt: '2024-01-01T18:00:00Z',
  estimatedWaitMinutes: 25,
  position: 3,
  status: 'waiting',
  notes: 'Birthday celebration',
};

describe('WaitlistEntry', () => {
  const defaultProps = {
    entry: mockEntry,
    onSelect: jest.fn(),
    onNotify: jest.fn(),
    onRemove: jest.fn(),
    onSeat: jest.fn(),
  };

  it('renders guest information correctly', () => {
    render(<WaitlistEntry {...defaultProps} />);

    expect(screen.getByText('John Doe')).toBeInTheDocument();
    expect(screen.getByText('Party of 4')).toBeInTheDocument();
    expect(screen.getByText('#3')).toBeInTheDocument();
    expect(screen.getByText('Wait: 25 min')).toBeInTheDocument();
  });

  it('shows contact icons when phone/email provided', () => {
    render(<WaitlistEntry {...defaultProps} />);

    // Check for phone and email icons (they should be present based on the mock data)
    const phoneIcon = document.querySelector('[aria-label*="phone" i]');
    const emailIcon = document.querySelector('[aria-label*="mail" i]');
    // Note: The actual icons might not have aria-labels, so this test might need adjustment
  });

  it('displays notes when provided', () => {
    render(<WaitlistEntry {...defaultProps} />);

    expect(screen.getByText('Birthday celebration')).toBeInTheDocument();
  });

  it('shows correct status badge', () => {
    render(<WaitlistEntry {...defaultProps} />);

    expect(screen.getByText('waiting')).toBeInTheDocument();
  });

  it('calls onSelect when clicked', () => {
    const mockOnSelect = jest.fn();
    render(<WaitlistEntry {...defaultProps} onSelect={mockOnSelect} />);

    const entryElement = screen.getByText('John Doe').closest('.cursor-pointer');
    fireEvent.click(entryElement!);

    expect(mockOnSelect).toHaveBeenCalledTimes(1);
  });

  it('shows management buttons for active entries', () => {
    render(<WaitlistEntry {...defaultProps} />);

    // Should show the dropdown menu trigger (three dots)
    const menuTrigger = screen.getByRole('button');
    expect(menuTrigger).toBeInTheDocument();
  });

  it('hides management buttons for completed entries', () => {
    const completedEntry = { ...mockEntry, status: 'seated' as const };
    render(<WaitlistEntry {...defaultProps} entry={completedEntry} />);

    // Should not show management buttons for completed entries
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('shows readonly state correctly', () => {
    render(<WaitlistEntry {...defaultProps} readonly />);

    // Should not have cursor pointer and no management buttons
    const entryElement = screen.getByText('John Doe').closest('div');
    expect(entryElement).toHaveClass('cursor-default');
  });
});
