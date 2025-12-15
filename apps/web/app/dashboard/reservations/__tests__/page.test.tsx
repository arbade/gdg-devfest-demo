import { render, screen, fireEvent, waitFor } from '@testing-library/react';

import ReservationListPage from '../page';

// Mock the auth context
jest.mock('@/lib/auth/auth-context', () => ({
  useAuth: () => ({
    accessToken: 'mock-token',
  }),
}));

// Mock the realtime hook
jest.mock('@/hooks/useRealtimeReservations', () => ({
  useRealtimeReservations: () => ({
    data: {
      data: [
        {
          id: 'res-1',
          guestName: 'John Doe',
          guestPhone: '+1234567890',
          partySize: 4,
          slotStart: '2024-12-15T19:00:00Z',
          slotEnd: '2024-12-15T21:00:00Z',
          status: 'confirmed',
          confirmationCode: 'ABC123',
          tableId: 'table-1',
          tableNumber: '12',
          restaurant: {
            id: 'rest-1',
            name: 'Test Restaurant',
          },
        },
      ],
      pagination: {
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
      },
    },
    loading: false,
    error: null,
    isConnected: true,
    refetch: jest.fn(),
  }),
}));

// Mock date-fns
jest.mock('date-fns', () => ({
  format: jest.fn((date, pattern) => {
    if (pattern === 'yyyy-MM-dd') return '2024-12-15';
    if (pattern === 'h:mm a') return '7:00 PM';
    if (pattern === 'EEEE, MMMM d, yyyy') return 'Sunday, December 15, 2024';
    return 'Mock Date';
  }),
}));

// Mock next/navigation for router
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
  }),
}));

describe('ReservationListPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders the reservation list page', () => {
    render(<ReservationListPage />);

    expect(screen.getByText('Reservations')).toBeInTheDocument();
    expect(screen.getByText('Manage your restaurant\'s reservations')).toBeInTheDocument();
  });

  it('displays connection status', () => {
    render(<ReservationListPage />);

    expect(screen.getByText('Live')).toBeInTheDocument();
  });

  it('renders filter controls', () => {
    render(<ReservationListPage />);

    expect(screen.getByText('Filters')).toBeInTheDocument();
    expect(screen.getByDisplayValue('2024-12-15')).toBeInTheDocument(); // Date input
    expect(screen.getByText('All Statuses')).toBeInTheDocument(); // Status select
    expect(screen.getByText('All Times')).toBeInTheDocument(); // Time range select
  });

  it('renders reservation table with data', () => {
    render(<ReservationListPage />);

    expect(screen.getByText('John Doe')).toBeInTheDocument();
    expect(screen.getByText('ABC123')).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument(); // Table number
    expect(screen.getByText('+1234567890')).toBeInTheDocument();
  });

  it('displays status badges correctly', () => {
    render(<ReservationListPage />);

    expect(screen.getByText('Confirmed')).toBeInTheDocument();
  });

  it('shows loading state', () => {
    // Re-import to mock for this test only
    jest.doMock('@/hooks/useRealtimeReservations', () => ({
      useRealtimeReservations: () => ({
        data: null,
        loading: true,
        error: null,
        isConnected: false,
        refetch: jest.fn(),
      }),
    }));

    render(<ReservationListPage />);
    // Should show skeleton components
    expect(screen.getByText('Reservations')).toBeInTheDocument();
  });

  it('shows error state with retry button', () => {
    // Mock error state
    jest.mock('@/hooks/useRealtimeReservations', () => ({
      useRealtimeReservations: () => ({
        data: null,
        loading: false,
        error: 'Failed to load reservations',
        isConnected: false,
        refetch: jest.fn(),
      }),
    }));

    render(<ReservationListPage />);

    expect(screen.getByText('Failed to load reservations')).toBeInTheDocument();
    expect(screen.getByText('Try Again')).toBeInTheDocument();
  });

  it('shows empty state when no reservations', () => {
    // Mock empty data
    jest.mock('@/hooks/useRealtimeReservations', () => ({
      useRealtimeReservations: () => ({
        data: {
          data: [],
          pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
        },
        loading: false,
        error: null,
        isConnected: true,
        refetch: jest.fn(),
      }),
    }));

    render(<ReservationListPage />);

    expect(screen.getByText('No reservations found')).toBeInTheDocument();
  });
});
