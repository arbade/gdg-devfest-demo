import { jest } from '@jest/globals';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

// Mock the required hooks and utilities
const mockUseAvailability = jest.fn();
const mockUseTableSelection = jest.fn();
const mockCreateStaffReservation = jest.fn();
const mockUseAuth = jest.fn();

jest.mock('@/hooks/useAvailability', () => ({
  useAvailability: mockUseAvailability,
}));

jest.mock('@/hooks/useTableSelection', () => ({
  useTableSelection: mockUseTableSelection,
}));

jest.mock('@/lib/api/reservation', () => ({
  createStaffReservation: mockCreateStaffReservation,
}));

jest.mock('@/lib/auth/auth-context', () => ({
  useAuth: mockUseAuth,
}));

// Mock date-fns
jest.mock('date-fns', () => ({
  format: jest.fn(() => '2024-12-09'),
  parseISO: jest.fn(),
  isBefore: jest.fn(() => false),
}));

// Mock next/image
jest.mock('next/image', () => ({
  __esModule: true,
  default: ({ src, alt, ...props }: any) => <img src={src} alt={alt} {...props} />,
}));

import { ManualBookingModal } from '../ManualBookingModal';

describe('ManualBookingModal', () => {
  const defaultProps = {
    isOpen: true,
    onClose: jest.fn(),
    onSuccess: jest.fn(),
    restaurantId: 'restaurant-123',
  };

  const mockUser = {
    accessToken: 'mock-token',
  };

  const mockAvailability = {
    slots: [
      {
        startTime: '2024-12-09T19:00:00.000Z',
        endTime: '2024-12-09T20:30:00.000Z',
        available: true,
        displayTime: '7:00 PM',
      },
    ],
    isLoading: false,
    error: null,
  };

  const mockTables = {
    tables: [
      {
        id: 'table-1',
        name: 'Table 1',
        capacity: 4,
        minCapacity: 2,
        isAvailable: true,
      },
    ],
    isLoading: false,
    error: null,
  };

  beforeEach(() => {
    jest.clearAllMocks();

    mockUseAuth.mockReturnValue(mockUser);
    mockUseAvailability.mockReturnValue(mockAvailability);
    mockUseTableSelection.mockReturnValue(mockTables);
    mockCreateStaffReservation.mockResolvedValue({
      success: true,
      data: {
        id: 'reservation-123',
        confirmationCode: 'ABC123',
      },
    });
  });

  it('renders modal when open', () => {
    render(<ManualBookingModal {...defaultProps} />);

    expect(screen.getByText('Manual Booking')).toBeInTheDocument();
    expect(screen.getByText('Guest Information')).toBeInTheDocument();
    expect(screen.getByText('Booking Details')).toBeInTheDocument();
  });

  it('does not render when closed', () => {
    render(<ManualBookingModal {...defaultProps} isOpen={false} />);

    expect(screen.queryByText('Manual Booking')).not.toBeInTheDocument();
  });

  it('validates required fields', async () => {
    const user = userEvent.setup();
    render(<ManualBookingModal {...defaultProps} />);

    const submitButton = screen.getByRole('button', { name: /create reservation/i });
    await user.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText('Guest name is required')).toBeInTheDocument();
      expect(screen.getByText('Phone number is required')).toBeInTheDocument();
      expect(screen.getByText('Please select a date')).toBeInTheDocument();
      expect(screen.getByText('Party size must be at least 1')).toBeInTheDocument();
    });
  });

  it('submits form with valid data', async () => {
    const user = userEvent.setup();
    render(<ManualBookingModal {...defaultProps} />);

    // Fill out the form
    await user.type(screen.getByLabelText(/guest name/i), 'John Doe');
    await user.type(screen.getByLabelText(/phone number/i), '+1234567890');
    await user.type(screen.getByLabelText(/email/i), 'john@example.com');

    // Select party size
    const partySizeSelect = screen.getByRole('combobox', { name: /party size/i });
    await user.click(partySizeSelect);
    await user.click(screen.getByText('2'));

    // Select date (mock the date picker)
    const dateInput = screen.getByDisplayValue(''); // Date picker input
    fireEvent.change(dateInput, { target: { value: new Date('2024-12-09') } });

    // Select time slot
    const timeSlotGrid = screen.getByText('7:00 PM'); // Mocked display time
    await user.click(timeSlotGrid);

    // Submit the form
    const submitButton = screen.getByRole('button', { name: /create reservation/i });
    await user.click(submitButton);

    await waitFor(() => {
      expect(mockCreateStaffReservation).toHaveBeenCalledWith(
        {
          restaurantId: 'restaurant-123',
          guestName: 'John Doe',
          guestPhone: '+1234567890',
          guestEmail: 'john@example.com',
          partySize: 2,
          slotStart: '2024-12-09T19:00:00.000Z',
          specialRequests: '',
          source: 'phone',
        },
        'mock-token'
      );
      expect(defaultProps.onSuccess).toHaveBeenCalled();
      expect(defaultProps.onClose).toHaveBeenCalled();
    });
  });

  it('shows loading state during submission', async () => {
    mockCreateStaffReservation.mockImplementation(
      () => new Promise(resolve => setTimeout(resolve, 100))
    );

    const user = userEvent.setup();
    render(<ManualBookingModal {...defaultProps} />);

    // Fill out minimal required fields quickly
    await user.type(screen.getByLabelText(/guest name/i), 'John Doe');
    await user.type(screen.getByLabelText(/phone number/i), '+1234567890');

    const partySizeSelect = screen.getByRole('combobox', { name: /party size/i });
    await user.click(partySizeSelect);
    await user.click(screen.getByText('2'));

    // Mock date selection
    const dateInput = screen.getByDisplayValue('');
    fireEvent.change(dateInput, { target: { value: new Date('2024-12-09') } });

    // Submit
    const submitButton = screen.getByRole('button', { name: /create reservation/i });
    await user.click(submitButton);

    expect(screen.getByText('Creating Reservation...')).toBeInTheDocument();
  });

  it('shows error message on submission failure', async () => {
    const errorMessage = 'Failed to create reservation';
    mockCreateStaffReservation.mockRejectedValue(new Error(errorMessage));

    const user = userEvent.setup();
    render(<ManualBookingModal {...defaultProps} />);

    // Fill out required fields
    await user.type(screen.getByLabelText(/guest name/i), 'John Doe');
    await user.type(screen.getByLabelText(/phone number/i), '+1234567890');

    const partySizeSelect = screen.getByRole('combobox', { name: /party size/i });
    await user.click(partySizeSelect);
    await user.click(screen.getByText('2'));

    // Mock date selection
    const dateInput = screen.getByDisplayValue('');
    fireEvent.change(dateInput, { target: { value: new Date('2024-12-09') } });

    // Submit
    const submitButton = screen.getByRole('button', { name: /create reservation/i });
    await user.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText(errorMessage)).toBeInTheDocument();
      expect(defaultProps.onSuccess).not.toHaveBeenCalled();
      expect(defaultProps.onClose).not.toHaveBeenCalled();
    });
  });

  it('closes modal when cancel is clicked', async () => {
    const user = userEvent.setup();
    render(<ManualBookingModal {...defaultProps} />);

    const cancelButton = screen.getByRole('button', { name: /cancel/i });
    await user.click(cancelButton);

    expect(defaultProps.onClose).toHaveBeenCalled();
  });

  it('validates phone number format', async () => {
    const user = userEvent.setup();
    render(<ManualBookingModal {...defaultProps} />);

    await user.type(screen.getByLabelText(/phone number/i), 'invalid-phone');

    const submitButton = screen.getByRole('button', { name: /create reservation/i });
    await user.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText(/valid phone number/i)).toBeInTheDocument();
    });
  });

  it('enforces party size limits', async () => {
    const user = userEvent.setup();
    render(<ManualBookingModal {...defaultProps} />);

    const partySizeSelect = screen.getByRole('combobox', { name: /party size/i });
    await user.click(partySizeSelect);

    // Should show options from 1 to 20
    expect(screen.getByText('1')).toBeInTheDocument();
    expect(screen.getByText('20')).toBeInTheDocument();
  });

  it('shows availability loading state', () => {
    mockUseAvailability.mockReturnValue({
      ...mockAvailability,
      isLoading: true,
    });

    render(<ManualBookingModal {...defaultProps} />);

    expect(screen.getByText('Loading available times...')).toBeInTheDocument();
  });

  it('shows availability error', () => {
    mockUseAvailability.mockReturnValue({
      ...mockAvailability,
      error: 'Failed to load availability',
    });

    render(<ManualBookingModal {...defaultProps} />);

    expect(screen.getByText('Failed to load available times. Please try again.')).toBeInTheDocument();
  });

  it('shows table selection when available', () => {
    render(<ManualBookingModal {...defaultProps} />);

    expect(screen.getByText('Table Assignment (Optional)')).toBeInTheDocument();
    expect(screen.getByText('Table 1 (Capacity: 2-4)')).toBeInTheDocument();
  });

  it('rate limits form submissions', async () => {
    // Mock timer for rate limiting test
    jest.useFakeTimers();

    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    render(<ManualBookingModal {...defaultProps} />);

    // Fill out required fields
    await user.type(screen.getByLabelText(/guest name/i), 'John Doe');
    await user.type(screen.getByLabelText(/phone number/i), '+1234567890');

    const partySizeSelect = screen.getByRole('combobox', { name: /party size/i });
    await user.click(partySizeSelect);
    await user.click(screen.getByText('2'));

    // Mock date selection
    const dateInput = screen.getByDisplayValue('');
    fireEvent.change(dateInput, { target: { value: new Date('2024-12-09') } });

    // Submit multiple times quickly
    const submitButton = screen.getByRole('button', { name: /create reservation/i });

    // First 3 submissions should work
    for (let i = 0; i < 3; i++) {
      await user.click(submitButton);
      expect(mockCreateStaffReservation).toHaveBeenCalledTimes(i + 1);
    }

    // 4th submission within the same minute should be rate limited
    await user.click(submitButton);
    expect(mockCreateStaffReservation).toHaveBeenCalledTimes(3); // No additional call
    expect(screen.getByText('Too many submissions. Please wait before trying again.')).toBeInTheDocument();

    jest.useRealTimers();
  });

  it('shows table loading state', () => {
    mockUseTableSelection.mockReturnValue({
      ...mockTables,
      isLoading: true,
    });

    render(<ManualBookingModal {...defaultProps} />);

    expect(screen.getByText('Loading tables...')).toBeInTheDocument();
  });
});
