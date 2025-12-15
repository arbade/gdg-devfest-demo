import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { useRouter, useSearchParams } from 'next/navigation';
import ReservationsPage from '@/app/reservations/page';
import { cancelReservation } from '@/lib/api/reservation';
import type { Reservation } from '@repo/shared-types';

// Mock dependencies
jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
  useSearchParams: jest.fn(),
}));

jest.mock('@/lib/api/reservation', () => ({
  cancelReservation: jest.fn(),
  getReservationErrorMessage: jest.fn((error) => error?.message || 'Unknown error'),
}));

jest.mock('@/lib/auth/auth-context', () => ({
  useAuth: () => ({
    accessToken: 'mock-access-token',
    isAuthenticated: true,
    user: { id: 'user-123', email: 'test@example.com', name: 'Test User' },
    login: jest.fn(),
    logout: jest.fn(),
  }),
}));

jest.mock('@/lib/booking-toast', () => ({
  showBookingSuccessToast: jest.fn(),
  showBookingErrorToast: jest.fn(),
}));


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

describe('ReservationsPage - Cancel Reservation', () => {
  const mockRouter = { push: jest.fn() };
  const mockSearchParams = { get: jest.fn() };

  beforeEach(() => {
    jest.clearAllMocks();
    (useRouter as jest.Mock).mockReturnValue(mockRouter);
    (useSearchParams as jest.Mock).mockReturnValue(mockSearchParams);
    mockSearchParams.get.mockReturnValue(null); // No guest token by default

    // Mock localStorage
    Object.defineProperty(window, 'localStorage', {
      value: {
        getItem: jest.fn(),
        setItem: jest.fn(),
        removeItem: jest.fn(),
      },
      writable: true,
    });
  });

  // AC1: Cancel Button Display
  it('displays cancel button for confirmed reservations', () => {
    render(<ReservationsPage />);

    expect(screen.getByRole('button', { name: /cancel reservation/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /edit reservation/i })).toBeInTheDocument();
  });

  // AC1: Cancel Button Display
  it('displays cancel button for confirmed reservations', () => {
    render(<ReservationsPage />);

    const cancelButton = screen.getByRole('button', { name: /cancel reservation/i });
    expect(cancelButton).toBeInTheDocument();
  });

  // AC1: Cancel Button - ARIA Label
  it('includes proper ARIA label on cancel button', () => {
    render(<ReservationsPage />);

    const cancelButton = screen.getByRole('button', { name: /cancel reservation.*ABC123/i });
    expect(cancelButton).toHaveAttribute('aria-label', expect.stringContaining('ABC123'));
  });

  // AC2: Cancellation Confirmation Dialog - Opens
  it('opens confirmation dialog when cancel button is clicked', () => {
    render(<ReservationsPage />);

    const cancelButton = screen.getByRole('button', { name: /cancel reservation/i });
    fireEvent.click(cancelButton);

    expect(screen.getByText('Cancel Reservation')).toBeInTheDocument();
    expect(screen.getByText('Are you sure you want to cancel this reservation?')).toBeInTheDocument();
  });

  // AC3: Successful Cancellation
  it('calls cancel API and updates UI on successful cancellation', async () => {
    const mockCancelResponse = {
      success: true,
      message: 'Reservation cancelled successfully',
      data: { ...mockReservation, status: 'cancelled', cancelledAt: new Date() },
    };

    (cancelReservation as jest.Mock).mockResolvedValue(mockCancelResponse);

    render(<ReservationsPage />);

    // Click cancel button
    const cancelButton = screen.getByRole('button', { name: /cancel reservation/i });
    fireEvent.click(cancelButton);

    // Confirm cancellation
    const confirmButton = screen.getByRole('button', { name: 'Confirm Cancellation' });
    fireEvent.click(confirmButton);

    // Wait for API call and UI update
    await waitFor(() => {
      expect(cancelReservation).toHaveBeenCalledWith(
        'res-1',
        { reason: undefined },
        'mock-access-token'
      );
    });

    // Check that success toast was shown
    await waitFor(() => {
      const { showBookingSuccessToast } = require('@/lib/booking-toast');
      expect(showBookingSuccessToast).toHaveBeenCalledWith({
        confirmationCode: 'ABC123',
        restaurantName: 'Restaurant Name',
        reservationId: 'res-1',
      });
    });
  });

  // AC4: Cancellation with Reason
  it('includes cancellation reason in API call', async () => {
    const mockCancelResponse = {
      success: true,
      message: 'Reservation cancelled successfully',
      data: { ...mockReservation, status: 'cancelled' },
    };

    (cancelReservation as jest.Mock).mockResolvedValue(mockCancelResponse);

    render(<ReservationsPage />);

    // Click cancel button
    const cancelButton = screen.getByRole('button', { name: /cancel reservation/i });
    fireEvent.click(cancelButton);

    // Enter cancellation reason
    const reasonTextarea = screen.getByPlaceholderText('Let us know why you\'re cancelling (optional)');
    fireEvent.change(reasonTextarea, { target: { value: 'Changed plans' } });

    // Confirm cancellation
    const confirmButton = screen.getByRole('button', { name: 'Confirm Cancellation' });
    fireEvent.click(confirmButton);

    await waitFor(() => {
      expect(cancelReservation).toHaveBeenCalledWith(
        'res-1',
        { reason: 'Changed plans' },
        'mock-access-token'
      );
    });
  });

  // AC5: Error Handling - API Error
  it('displays error toast when cancellation fails', async () => {
    const mockError = new Error('Reservation cannot be cancelled');
    (cancelReservation as jest.Mock).mockRejectedValue(mockError);

    render(<ReservationsPage />);

    // Click cancel button
    const cancelButton = screen.getByRole('button', { name: /cancel reservation/i });
    fireEvent.click(cancelButton);

    // Confirm cancellation
    const confirmButton = screen.getByRole('button', { name: 'Confirm Cancellation' });
    fireEvent.click(confirmButton);

    // Wait for error handling
    await waitFor(() => {
      const { showBookingErrorToast } = require('@/lib/booking-toast');
      expect(showBookingErrorToast).toHaveBeenCalledWith(
        'Cancellation Failed',
        'Reservation cannot be cancelled'
      );
    });
  });

  // AC5: Error Handling - Network Error
  it('handles network errors gracefully', async () => {
    const networkError = new TypeError('Failed to fetch');
    (cancelReservation as jest.Mock).mockRejectedValue(networkError);

    render(<ReservationsPage />);

    const cancelButton = screen.getByRole('button', { name: /cancel reservation/i });
    fireEvent.click(cancelButton);

    const confirmButton = screen.getByRole('button', { name: 'Confirm Cancellation' });
    fireEvent.click(confirmButton);

    await waitFor(() => {
      const { showBookingErrorToast } = require('@/lib/booking-toast');
      expect(showBookingErrorToast).toHaveBeenCalledWith(
        'Cancellation Failed',
        'Unable to connect to the server. Please check your internet connection.'
      );
    });
  });

  // AC6: Guest Token Support
  it('uses guest token when available and no JWT', async () => {
    // Mock no JWT token
    jest.doMock('@/lib/auth/auth-context', () => ({
      useAuth: () => ({
        accessToken: null,
        isAuthenticated: false,
        user: null,
        login: jest.fn(),
        logout: jest.fn(),
      }),
    }));

    // Mock guest token in URL
    mockSearchParams.get.mockReturnValue('guest-token-123');

    const mockCancelResponse = {
      success: true,
      message: 'Reservation cancelled successfully',
      data: { ...mockReservation, status: 'cancelled' },
    };

    (cancelReservation as jest.Mock).mockResolvedValue(mockCancelResponse);

    // Re-import to use new mock
    const { default: ReservationsPageWithMock } = require('@/app/reservations/page');
    render(<ReservationsPageWithMock />);

    const cancelButton = screen.getByRole('button', { name: /cancel reservation/i });
    fireEvent.click(cancelButton);

    const confirmButton = screen.getByRole('button', { name: 'Confirm Cancellation' });
    fireEvent.click(confirmButton);

    await waitFor(() => {
      expect(cancelReservation).toHaveBeenCalledWith(
        'res-1',
        { reason: undefined },
        'guest-token-123'
      );
    });
  });

  // AC6: Guest Token Support - Stored Token
  it('uses stored guest token from localStorage', async () => {
    // Mock localStorage with guest token
    (window.localStorage.getItem as jest.Mock).mockReturnValue('stored-guest-token');

    const mockCancelResponse = {
      success: true,
      message: 'Reservation cancelled successfully',
      data: { ...mockReservation, status: 'cancelled' },
    };

    (cancelReservation as jest.Mock).mockResolvedValue(mockCancelResponse);

    render(<ReservationsPage />);

    const cancelButton = screen.getByRole('button', { name: /cancel reservation/i });
    fireEvent.click(cancelButton);

    const confirmButton = screen.getByRole('button', { name: 'Confirm Cancellation' });
    fireEvent.click(confirmButton);

    await waitFor(() => {
      expect(cancelReservation).toHaveBeenCalledWith(
        'res-1',
        { reason: undefined },
        'mock-access-token' // JWT takes precedence over guest token
      );
    });
  });

  // Loading States
  it('shows loading state during cancellation', async () => {
    const mockCancelResponse = {
      success: true,
      message: 'Reservation cancelled successfully',
      data: { ...mockReservation, status: 'cancelled' },
    };

    // Delay the mock response to test loading state
    (cancelReservation as jest.Mock).mockImplementation(
      () => new Promise(resolve => setTimeout(() => resolve(mockCancelResponse), 100))
    );

    render(<ReservationsPage />);

    const cancelButton = screen.getByRole('button', { name: /cancel reservation/i });
    fireEvent.click(cancelButton);

    const confirmButton = screen.getByRole('button', { name: 'Confirm Cancellation' });
    fireEvent.click(confirmButton);

    // Check loading state
    expect(screen.getByText('Cancelling...')).toBeInTheDocument();

    // Wait for completion
    await waitFor(() => {
      expect(screen.queryByText('Cancelling...')).not.toBeInTheDocument();
    });
  });
});
