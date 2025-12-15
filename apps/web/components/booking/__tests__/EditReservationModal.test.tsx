// Mock date-fns
jest.mock('date-fns', () => ({
  format: jest.fn((date, pattern) => {
    if (pattern.includes('EEEE, MMMM d, yyyy')) {
      return 'Wednesday, December 25, 2024 at 7:00 PM';
    }
    if (pattern.includes('MMM d, yyyy')) {
      return 'Dec 25, 2024';
    }
    if (pattern.includes('h:mm a')) {
      return '7:00 PM';
    }
    return 'Mock Date';
  }),
}));

import type { Reservation } from '@repo/shared-types';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

import { EditReservationModal } from '../EditReservationModal';

// Mock the hooks and API calls
jest.mock('@/hooks/useDebouncedValue', () => ({
  useDebounce: (value: any) => value,
}));

jest.mock('@/hooks/useAvailability', () => ({
  useAvailability: jest.fn(() => ({
    data: {
      restaurantId: 'rest-1',
      date: '2024-12-25',
      partySize: 4,
      duration: 90,
      slots: [
        {
          startTime: new Date('2024-12-25T19:00:00'),
          endTime: new Date('2024-12-25T20:30:00'),
          availableTables: 2,
          isAvailable: true,
        },
      ],
    },
    isLoading: false,
  })),
}));

jest.mock('@/lib/api/reservation', () => ({
  updateReservation: jest.fn(),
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

const mockReservation: Reservation = {
  id: 'res-1',
  restaurantId: 'rest-1',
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
  onSave: jest.fn(),
};

// Mock localStorage
Object.defineProperty(window, 'localStorage', {
  value: {
    getItem: jest.fn(() => 'mock-auth-token'),
    setItem: jest.fn(),
    removeItem: jest.fn(),
  },
  writable: true,
});

describe('EditReservationModal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders modal with reservation details', () => {
    render(<EditReservationModal {...defaultProps} />);

    expect(screen.getByText('Edit Reservation')).toBeInTheDocument();
    expect(screen.getByText('Current Reservation')).toBeInTheDocument();
    expect(screen.getByDisplayValue('4')).toBeInTheDocument(); // party size
  });

  it('pre-fills form with current reservation data', () => {
    render(<EditReservationModal {...defaultProps} />);

    const dateInput = screen.getByDisplayValue('2024-12-25');
    const timeInput = screen.getByDisplayValue('19:00');
    const partySizeInput = screen.getByDisplayValue('4');

    expect(dateInput).toBeInTheDocument();
    expect(timeInput).toBeInTheDocument();
    expect(partySizeInput).toBeInTheDocument();
  });

  it('shows "No changes made" when form is unchanged', () => {
    render(<EditReservationModal {...defaultProps} />);

    expect(screen.getByText('No changes made')).toBeInTheDocument();
  });

  it('shows changes when form data is modified', async () => {
    render(<EditReservationModal {...defaultProps} />);

    const timeInput = screen.getByDisplayValue('19:00');
    fireEvent.change(timeInput, { target: { value: '20:00' } });

    await waitFor(() => {
      expect(screen.getByText(/Time changed/)).toBeInTheDocument();
    });
  });

  it('disables save button when no changes are made', () => {
    render(<EditReservationModal {...defaultProps} />);

    const saveButton = screen.getByRole('button', { name: /save changes/i });
    expect(saveButton).toBeDisabled();
  });

  it('enables save button when changes are made', async () => {
    render(<EditReservationModal {...defaultProps} />);

    const timeInput = screen.getByDisplayValue('19:00');
    fireEvent.change(timeInput, { target: { value: '20:00' } });

    await waitFor(() => {
      const saveButton = screen.getByRole('button', { name: /save changes/i });
      expect(saveButton).not.toBeDisabled();
    });
  });

  it('shows availability status', async () => {
    render(<EditReservationModal {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByText('Available')).toBeInTheDocument();
    });
  });

  it('opens confirmation dialog when save is clicked', async () => {
    render(<EditReservationModal {...defaultProps} />);

    const timeInput = screen.getByDisplayValue('19:00');
    fireEvent.change(timeInput, { target: { value: '20:00' } });

    await waitFor(() => {
      const saveButton = screen.getByRole('button', { name: /save changes/i });
      fireEvent.click(saveButton);
    });

    expect(screen.getByText('Confirm Changes')).toBeInTheDocument();
  });

  it('closes modal when cancel is clicked', () => {
    render(<EditReservationModal {...defaultProps} />);

    const cancelButton = screen.getByRole('button', { name: /cancel/i });
    fireEvent.click(cancelButton);

    expect(defaultProps.onClose).toHaveBeenCalled();
  });

  it('does not render when isOpen is false', () => {
    render(<EditReservationModal {...defaultProps} isOpen={false} />);

    expect(screen.queryByText('Edit Reservation')).not.toBeInTheDocument();
  });
});
