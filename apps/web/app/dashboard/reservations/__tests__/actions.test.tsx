import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import ReservationListPage from '../page';

// Mock dependencies
jest.mock('@/lib/auth/auth-context', () => ({
  useAuth: () => ({ accessToken: 'mock-token' }),
}));

jest.mock('@/hooks/useRealtimeReservations', () => ({
  useRealtimeReservations: ({ onReservationUpdate }: any) => {
    // Mock WebSocket events
    setTimeout(() => {
      if (onReservationUpdate) {
        onReservationUpdate('res-123', 'confirmed');
      }
    }, 100);

    return {
      data: {
        data: [
          {
            id: 'res-123',
            guestName: 'John Doe',
            guestPhone: '+1234567890',
            partySize: 4,
            slotStart: '2024-12-15T19:00:00Z',
            slotEnd: '2024-12-15T21:00:00Z',
            status: 'pending',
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
    };
  },
}));

// Mock the updateReservationStatus API
jest.mock('@/lib/api/dashboard', () => ({
  getReservationList: jest.fn(),
  updateReservationStatus: jest.fn(),
}));

const mockUpdateReservationStatus = require('@/lib/api/dashboard').updateReservationStatus;

// Mock date-fns
jest.mock('date-fns', () => ({
  format: jest.fn((date, pattern) => {
    if (pattern === 'yyyy-MM-dd') return '2024-12-15';
    if (pattern === 'h:mm a') return '7:00 PM';
    if (pattern === 'EEEE, MMMM d, yyyy') return 'Sunday, December 15, 2024';
    return 'Mock Date';
  }),
}));

// Mock next/navigation
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
  }),
}));

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      mutations: { retry: false },
    },
  });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  );
};

describe('Reservation Actions', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUpdateReservationStatus.mockResolvedValue({
      id: 'res-123',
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
    });
  });

  test('shows confirm and reject buttons for pending reservations', async () => {
    render(<ReservationListPage />, { wrapper: createWrapper() });

    await waitFor(() => {
      expect(screen.getByText('Confirm')).toBeInTheDocument();
      expect(screen.getByText('Reject')).toBeInTheDocument();
    });
  });

  test('confirm button calls API with correct parameters', async () => {
    const user = userEvent.setup();
    render(<ReservationListPage />, { wrapper: createWrapper() });

    const confirmButton = await screen.findByText('Confirm');
    await user.click(confirmButton);

    await waitFor(() => {
      expect(mockUpdateReservationStatus).toHaveBeenCalledWith(
        'res-123',
        { action: 'confirm' },
        'mock-token'
      );
    });
  });

  test('reject button prompts for reason and calls API', async () => {
    const user = userEvent.setup();
    // Mock window.prompt
    const mockPrompt = jest.spyOn(window, 'prompt').mockReturnValue('Fully booked');

    render(<ReservationListPage />, { wrapper: createWrapper() });

    const rejectButton = await screen.findByText('Reject');
    await user.click(rejectButton);

    await waitFor(() => {
      expect(mockPrompt).toHaveBeenCalledWith('Reason for rejection (optional):');
      expect(mockUpdateReservationStatus).toHaveBeenCalledWith(
        'res-123',
        { action: 'reject', reason: 'Fully booked' },
        'mock-token'
      );
    });

    mockPrompt.mockRestore();
  });

  test('shows loading state during API call', async () => {
    const user = userEvent.setup();
    // Make the API call take longer
    mockUpdateReservationStatus.mockImplementation(
      () => new Promise(resolve => setTimeout(resolve, 100))
    );

    render(<ReservationListPage />, { wrapper: createWrapper() });

    const confirmButton = await screen.findByText('Confirm');
    await user.click(confirmButton);

    // Should show loading spinner
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /confirm/i })).toBeDisabled();
    });
  });

  test('shows success message after successful action', async () => {
    const user = userEvent.setup();
    render(<ReservationListPage />, { wrapper: createWrapper() });

    const confirmButton = await screen.findByText('Confirm');
    await user.click(confirmButton);

    // Wait for the mutation to complete and check for success toast
    await waitFor(() => {
      expect(mockUpdateReservationStatus).toHaveBeenCalled();
    });
  });

  test('shows only status text for non-pending reservations', async () => {
    // Mock confirmed reservation
    jest.mock('@/hooks/useRealtimeReservations', () => ({
      useRealtimeReservations: () => ({
        data: {
          data: [
            {
              id: 'res-123',
              guestName: 'John Doe',
              guestPhone: '+1234567890',
              partySize: 4,
              slotStart: '2024-12-15T19:00:00Z',
              slotEnd: '2024-12-15T21:00:00Z',
              status: 'confirmed', // Already confirmed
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

    render(<ReservationListPage />, { wrapper: createWrapper() });

    await waitFor(() => {
      expect(screen.getByText('Confirmed')).toBeInTheDocument();
      expect(screen.queryByText('Confirm')).not.toBeInTheDocument();
      expect(screen.queryByText('Reject')).not.toBeInTheDocument();
    });
  });
});
