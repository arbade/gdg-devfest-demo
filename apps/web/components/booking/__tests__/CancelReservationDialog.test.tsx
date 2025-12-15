import type { Reservation } from '@repo/shared-types';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

import { CancelReservationDialog } from '../CancelReservationDialog';


const mockReservation: Reservation = {
  id: 'res-1',
  restaurantId: 'rest-1',
  restaurant: { id: 'rest-1', name: 'The Italian Place' },
  userId: 'user-123',
  guestName: 'John Doe',
  guestEmail: 'john@example.com',
  guestPhone: '+1234567890',
  partySize: 4,
  slotStart: new Date('2024-12-25T19:00:00'),
  slotEnd: new Date('2024-12-25T20:30:00'),
  status: 'confirmed',
  specialRequests: 'Window table please',
  source: 'web',
  confirmationCode: 'ABC123',
  createdAt: new Date(),
  updatedAt: new Date(),
};

const defaultProps = {
  reservation: mockReservation,
  isOpen: true,
  onClose: jest.fn(),
  onConfirm: jest.fn(),
  isLoading: false,
};

describe('CancelReservationDialog', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // AC2: Cancellation Confirmation Dialog
  it('displays confirmation dialog with reservation details', () => {
    render(<CancelReservationDialog {...defaultProps} />);

    expect(screen.getByText('Cancel Reservation')).toBeInTheDocument();
    expect(screen.getByText('Are you sure you want to cancel this reservation?')).toBeInTheDocument();
    expect(screen.getByText('Restaurant:')).toBeInTheDocument();
    expect(screen.getByText('The Italian Place')).toBeInTheDocument();
    expect(screen.getByText('Date:')).toBeInTheDocument();
    expect(screen.getByText('Time:')).toBeInTheDocument();
    expect(screen.getByText('Party Size:')).toBeInTheDocument();
    expect(screen.getByText('Confirmation Code:')).toBeInTheDocument();
    expect(screen.getByText('ABC123')).toBeInTheDocument();
  });

  // AC2: Cancellation Confirmation Dialog - Optional Reason
  it('includes optional cancellation reason textarea', () => {
    render(<CancelReservationDialog {...defaultProps} />);

    expect(screen.getByLabelText('Cancellation Reason (Optional)')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Let us know why you\'re cancelling (optional)')).toBeInTheDocument();
  });

  // AC2: Cancellation Confirmation Dialog - Policy Notice
  it('displays cancellation policy notice', () => {
    render(<CancelReservationDialog {...defaultProps} />);

    expect(screen.getByText('Cancellation Policy:')).toBeInTheDocument();
    expect(screen.getByText(/Free cancellation up to 2 hours/)).toBeInTheDocument();
  });

  // AC2: Cancellation Confirmation Dialog - Buttons
  it('displays confirm and cancel buttons', () => {
    render(<CancelReservationDialog {...defaultProps} />);

    expect(screen.getByRole('button', { name: 'Keep Reservation' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Confirm Cancellation' })).toBeInTheDocument();
  });

  // AC4: Cancellation with Reason
  it('calls onConfirm with reason when provided', async () => {
    const mockOnConfirm = jest.fn();
    render(<CancelReservationDialog {...defaultProps} onConfirm={mockOnConfirm} />);

    const reasonTextarea = screen.getByPlaceholderText('Let us know why you\'re cancelling (optional)');
    fireEvent.change(reasonTextarea, { target: { value: 'Changed plans' } });

    const confirmButton = screen.getByRole('button', { name: 'Confirm Cancellation' });
    fireEvent.click(confirmButton);

    expect(mockOnConfirm).toHaveBeenCalledWith('Changed plans');
  });

  // AC4: Cancellation with Reason - Empty Reason
  it('calls onConfirm with undefined when no reason provided', () => {
    const mockOnConfirm = jest.fn();
    render(<CancelReservationDialog {...defaultProps} onConfirm={mockOnConfirm} />);

    const confirmButton = screen.getByRole('button', { name: 'Confirm Cancellation' });
    fireEvent.click(confirmButton);

    expect(mockOnConfirm).toHaveBeenCalledWith(undefined);
  });

  // Loading State
  it('disables buttons and shows loading state when isLoading is true', () => {
    render(<CancelReservationDialog {...defaultProps} isLoading={true} />);

    expect(screen.getByRole('button', { name: 'Keep Reservation' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancelling...' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancelling...' })).toBeDisabled();
  });

  // Dialog Close
  it('calls onClose when cancel button is clicked', () => {
    const mockOnClose = jest.fn();
    render(<CancelReservationDialog {...defaultProps} onClose={mockOnClose} />);

    const cancelButton = screen.getByRole('button', { name: 'Keep Reservation' });
    fireEvent.click(cancelButton);

    expect(mockOnClose).toHaveBeenCalled();
  });

  // Accessibility - ARIA Labels
  it('includes proper accessibility labels', () => {
    render(<CancelReservationDialog {...defaultProps} />);

    expect(screen.getByLabelText('Cancellation Reason (Optional)')).toBeInTheDocument();
  });

  // Dialog Visibility
  it('does not render when isOpen is false', () => {
    render(<CancelReservationDialog {...defaultProps} isOpen={false} />);

    expect(screen.queryByText('Cancel Reservation')).not.toBeInTheDocument();
  });
});
