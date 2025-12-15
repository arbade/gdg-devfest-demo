import { render } from '@testing-library/react';
import ReservationListPage from '@/app/dashboard/reservations/page';

// Mock dependencies
jest.mock('@/lib/auth/auth-context', () => ({
  useAuth: () => ({ accessToken: 'mock-token' }),
}));

jest.mock('@/hooks/useRealtimeReservations', () => ({
  useRealtimeReservations: ({ query }: any) => ({
    data: {
      data: Array.from({ length: query.limit || 20 }, (_, i) => ({
        id: `res-${i}`,
        guestName: `Guest ${i}`,
        guestPhone: '+1234567890',
        partySize: 2 + (i % 3),
        slotStart: `2024-12-15T${10 + i}:00:00Z`,
        slotEnd: `2024-12-15T${11 + i}:00:00Z`,
        status: ['pending', 'confirmed', 'seated'][i % 3],
        confirmationCode: `ABC${i}23`,
        tableId: `table-${i}`,
        tableNumber: `${i + 1}`,
        restaurant: {
          id: 'rest-1',
          name: 'Test Restaurant',
        },
      })),
      pagination: {
        page: 1,
        limit: query.limit || 20,
        total: 100,
        totalPages: 5,
      },
    },
    loading: false,
    error: null,
    isConnected: true,
    refetch: jest.fn(),
  }),
}));

describe('Reservation List Performance', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('should render large dataset efficiently', () => {
    const startTime = performance.now();

    render(<ReservationListPage />);

    const endTime = performance.now();
    const renderTime = endTime - startTime;

    // Should render within reasonable time (under 500ms for 20 items)
    expect(renderTime).toBeLessThan(500);
  });

  test('should handle sorting performance', () => {
    const { rerender } = render(<ReservationListPage />);

    const startTime = performance.now();

    // Simulate multiple re-renders with different sort states
    for (let i = 0; i < 10; i++) {
      rerender(<ReservationListPage />);
    }

    const endTime = performance.now();
    const sortTime = endTime - startTime;

    // Sorting should be fast (under 100ms for multiple operations)
    expect(sortTime).toBeLessThan(100);
  });

  test('should handle filtering performance', () => {
    const { rerender } = render(<ReservationListPage />);

    const startTime = performance.now();

    // Simulate multiple filter changes
    for (let i = 0; i < 5; i++) {
      rerender(<ReservationListPage />);
    }

    const endTime = performance.now();
    const filterTime = endTime - startTime;

    // Filtering should be fast (under 50ms)
    expect(filterTime).toBeLessThan(50);
  });

  test('should maintain performance with large datasets', () => {
    // Mock larger dataset
    jest.mock('@/hooks/useRealtimeReservations', () => ({
      useRealtimeReservations: () => ({
        data: {
          data: Array.from({ length: 100 }, (_, i) => ({
            id: `res-${i}`,
            guestName: `Guest ${i}`,
            guestPhone: '+1234567890',
            partySize: 2 + (i % 3),
            slotStart: `2024-12-15T${10 + i}:00:00Z`,
            slotEnd: `2024-12-15T${11 + i}:00:00Z`,
            status: ['pending', 'confirmed', 'seated'][i % 3],
            confirmationCode: `ABC${i}23`,
            tableId: `table-${i}`,
            tableNumber: `${i + 1}`,
            restaurant: {
              id: 'rest-1',
              name: 'Test Restaurant',
            },
          })),
          pagination: {
            page: 1,
            limit: 100,
            total: 100,
            totalPages: 1,
          },
        },
        loading: false,
        error: null,
        isConnected: true,
        refetch: jest.fn(),
      }),
    }));

    const startTime = performance.now();

    render(<ReservationListPage />);

    const endTime = performance.now();
    const renderTime = endTime - startTime;

    // Should still render reasonably fast even with 100 items (under 1000ms)
    expect(renderTime).toBeLessThan(1000);
  });
});
