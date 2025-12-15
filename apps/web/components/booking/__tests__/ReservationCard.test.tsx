import type { Reservation } from '@repo/shared-types';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

import { ReservationCard } from '../ReservationCard';

// Mock Next.js Image component
jest.mock('next/image', () => ({
  __esModule: true,
  default: ({ src, alt, ...props }: any) => <img src={src} alt={alt} {...props} />,
}));

// Mock date-fns
jest.mock('date-fns', () => ({
  format: jest.fn((date, pattern) => {
    if (pattern.includes('EEEE, MMMM d, yyyy')) {
      return 'Wednesday, December 25, 2024';
    }
    if (pattern.includes('h:mm a')) {
      return '7:00 PM';
    }
    return 'Mock Date';
  }),
}));

const mockReservation: Reservation = {
  id: 'res-1',
  restaurantId: 'rest-1',
  restaurant: {
    id: 'rest-1',
    name: 'Test Restaurant',
    photo_url: 'https://example.com/photo.jpg',
  },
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

const mockHandlers = {
  onEdit: jest.fn(),
  onCancel: jest.fn(),
  onGetDirections: jest.fn(),
};

describe('ReservationCard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders reservation details correctly', () => {
    render(<ReservationCard reservation={mockReservation} {...mockHandlers} />);

    expect(screen.getByText('Test Restaurant')).toBeInTheDocument();
    expect(screen.getByText('Wednesday, December 25, 2024')).toBeInTheDocument();
    expect(screen.getByText('7:00 PM')).toBeInTheDocument();
    expect(screen.getByText('4 guests')).toBeInTheDocument();
    expect(screen.getByText('ABC123')).toBeInTheDocument();
    expect(screen.getByText('Window table please')).toBeInTheDocument();
    expect(screen.getByText('Confirmed')).toBeInTheDocument();
  });

  it('renders restaurant photo when available', () => {
    render(<ReservationCard reservation={mockReservation} {...mockHandlers} />);

    const image = screen.getByAltText('Test Restaurant restaurant');
    expect(image).toBeInTheDocument();
    expect(image).toHaveAttribute('src', 'https://example.com/photo.jpg');
  });

  it('does not render photo when not available', () => {
    const reservationWithoutPhoto = {
      ...mockReservation,
      restaurant: { ...mockReservation.restaurant, photo_url: undefined },
    };

    render(<ReservationCard reservation={reservationWithoutPhoto} {...mockHandlers} />);

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('shows edit and cancel buttons for confirmed reservations', () => {
    render(<ReservationCard reservation={mockReservation} {...mockHandlers} />);

    expect(screen.getByRole('button', { name: /edit/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /cancel/i })).toBeInTheDocument();
  });

  it('hides edit and cancel buttons for completed reservations', () => {
    const completedReservation = { ...mockReservation, status: 'completed' as const };

    render(<ReservationCard reservation={completedReservation} {...mockHandlers} />);

    expect(screen.queryByRole('button', { name: /edit/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cancel/i })).not.toBeInTheDocument();
  });

  it('calls onEdit when edit button is clicked', () => {
    render(<ReservationCard reservation={mockReservation} {...mockHandlers} />);

    const editButton = screen.getByRole('button', { name: /edit/i });
    fireEvent.click(editButton);

    expect(mockHandlers.onEdit).toHaveBeenCalledWith(mockReservation);
  });

  it('calls onCancel when cancel button is clicked', () => {
    render(<ReservationCard reservation={mockReservation} {...mockHandlers} />);

    const cancelButton = screen.getByRole('button', { name: /cancel/i });
    fireEvent.click(cancelButton);

    expect(mockHandlers.onCancel).toHaveBeenCalledWith(mockReservation);
  });

  it('calls onGetDirections when directions button is clicked', () => {
    // Mock window.open
    const mockOpen = jest.fn();
    Object.defineProperty(window, 'open', {
      writable: true,
      value: mockOpen,
    });

    render(<ReservationCard reservation={mockReservation} {...mockHandlers} />);

    const directionsButton = screen.getByRole('button', { name: /directions/i });
    fireEvent.click(directionsButton);

    expect(mockOpen).toHaveBeenCalledWith(
      'https://www.google.com/maps/search/?api=1&query=Test%20Restaurant',
      '_blank',
      'noopener,noreferrer'
    );
  });

  it('copies confirmation code to clipboard when copy button is clicked', async () => {
    // Mock clipboard API
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: jest.fn().mockResolvedValue(undefined),
      },
      writable: true,
    });

    render(<ReservationCard reservation={mockReservation} {...mockHandlers} />);

    const copyButton = screen.getByRole('button', { name: /copy confirmation code/i });
    fireEvent.click(copyButton);

    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith('ABC123');
    });
  });

  it('handles different reservation statuses', () => {
    const statuses = ['pending', 'confirmed', 'cancelled', 'completed'] as const;

    statuses.forEach((status) => {
      const reservation = { ...mockReservation, status };
      const { rerender } = render(<ReservationCard reservation={reservation} {...mockHandlers} />);

      const statusText = status.charAt(0).toUpperCase() + status.slice(1).replace('_', ' ');
      expect(screen.getByText(statusText)).toBeInTheDocument();

      rerender(<ReservationCard reservation={reservation} {...mockHandlers} />);
    });
  });

  it('displays fallback text when restaurant name is not available', () => {
    const reservationWithoutRestaurant = {
      ...mockReservation,
      restaurant: undefined,
    };

    render(<ReservationCard reservation={reservationWithoutRestaurant} {...mockHandlers} />);

    expect(screen.getByText('Restaurant')).toBeInTheDocument();
  });
});
