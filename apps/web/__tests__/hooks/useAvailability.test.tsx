import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAvailability, getAvailabilityErrorMessage } from '@/hooks/useAvailability';
import { ApiError, NetworkError } from '@/lib/api/auth';

// Mock fetch
global.fetch = jest.fn();

const mockAvailabilityResponse = {
  restaurantId: 'restaurant-123',
  date: '2024-12-06',
  partySize: 2,
  duration: 90,
  slots: [
    {
      startTime: '2024-12-06T18:00:00.000Z',
      endTime: '2024-12-06T20:00:00.000Z',
      availableTables: 3,
      isAvailable: true,
    },
    {
      startTime: '2024-12-06T18:30:00.000Z',
      endTime: '2024-12-06T20:30:00.000Z',
      availableTables: 2,
      isAvailable: true,
    },
  ],
};

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return function Wrapper({ children }: { children: React.ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  };
}

describe('useAvailability', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (global.fetch as jest.Mock).mockReset();
  });

  describe('successful fetch', () => {
    it('fetches availability data successfully', async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockAvailabilityResponse),
      });

      const { result } = renderHook(
        () =>
          useAvailability({
            restaurantId: 'restaurant-123',
            date: '2024-12-06',
            partySize: 2,
          }),
        { wrapper: createWrapper() }
      );

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toEqual(mockAvailabilityResponse);
      expect(result.current.data?.slots).toHaveLength(2);
    });

    it('includes sessionId in query params when provided', async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockAvailabilityResponse),
      });

      renderHook(
        () =>
          useAvailability({
            restaurantId: 'restaurant-123',
            date: '2024-12-06',
            partySize: 2,
            sessionId: 'session-456',
          }),
        { wrapper: createWrapper() }
      );

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalled();
      });

      const fetchUrl = (global.fetch as jest.Mock).mock.calls[0][0];
      expect(fetchUrl).toContain('sessionId=session-456');
    });
  });

  describe('error handling', () => {
    it('handles API error responses', async () => {
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: false,
        json: () =>
          Promise.resolve({
            code: 'RESTAURANT_NOT_FOUND',
            message: 'Restaurant not found',
          }),
      });

      const { result } = renderHook(
        () =>
          useAvailability({
            restaurantId: 'invalid-id',
            date: '2024-12-06',
            partySize: 2,
          }),
        { wrapper: createWrapper() }
      );

      await waitFor(
        () => {
          expect(result.current.isError).toBe(true);
        },
        { timeout: 5000 }
      );

      expect(result.current.error).toBeInstanceOf(ApiError);
    });

    it('handles network errors', async () => {
      (global.fetch as jest.Mock).mockRejectedValue(
        new TypeError('Failed to fetch')
      );

      const { result } = renderHook(
        () =>
          useAvailability({
            restaurantId: 'restaurant-123',
            date: '2024-12-06',
            partySize: 2,
          }),
        { wrapper: createWrapper() }
      );

      await waitFor(
        () => {
          expect(result.current.isError).toBe(true);
        },
        { timeout: 5000 }
      );

      expect(result.current.error).toBeInstanceOf(NetworkError);
    });
  });

  describe('query behavior', () => {
    it('does not fetch when disabled', async () => {
      renderHook(
        () =>
          useAvailability({
            restaurantId: 'restaurant-123',
            date: '2024-12-06',
            partySize: 2,
            enabled: false,
          }),
        { wrapper: createWrapper() }
      );

      // Wait a tick to ensure no fetch is made
      await new Promise((resolve) => setTimeout(resolve, 100));

      expect(global.fetch).not.toHaveBeenCalled();
    });

    it('does not fetch when restaurantId is empty', async () => {
      renderHook(
        () =>
          useAvailability({
            restaurantId: '',
            date: '2024-12-06',
            partySize: 2,
          }),
        { wrapper: createWrapper() }
      );

      await new Promise((resolve) => setTimeout(resolve, 100));

      expect(global.fetch).not.toHaveBeenCalled();
    });

    it('does not fetch when partySize is 0', async () => {
      renderHook(
        () =>
          useAvailability({
            restaurantId: 'restaurant-123',
            date: '2024-12-06',
            partySize: 0,
          }),
        { wrapper: createWrapper() }
      );

      await new Promise((resolve) => setTimeout(resolve, 100));

      expect(global.fetch).not.toHaveBeenCalled();
    });

    it('refetches when date changes', async () => {
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockAvailabilityResponse),
      });

      const { result, rerender } = renderHook(
        ({ date }) =>
          useAvailability({
            restaurantId: 'restaurant-123',
            date,
            partySize: 2,
          }),
        {
          wrapper: createWrapper(),
          initialProps: { date: '2024-12-06' },
        }
      );

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      rerender({ date: '2024-12-07' });

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledTimes(2);
      });
    });

    it('refetches when partySize changes', async () => {
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockAvailabilityResponse),
      });

      const { result, rerender } = renderHook(
        ({ partySize }) =>
          useAvailability({
            restaurantId: 'restaurant-123',
            date: '2024-12-06',
            partySize,
          }),
        {
          wrapper: createWrapper(),
          initialProps: { partySize: 2 },
        }
      );

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      rerender({ partySize: 4 });

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledTimes(2);
      });
    });
  });
});

describe('getAvailabilityErrorMessage', () => {
  it('returns appropriate message for RESTAURANT_NOT_FOUND', () => {
    const error = new ApiError('RESTAURANT_NOT_FOUND', 'Restaurant not found');
    expect(getAvailabilityErrorMessage(error)).toBe(
      'Restaurant not found. It may have been removed.'
    );
  });

  it('returns appropriate message for INVALID_DATE', () => {
    const error = new ApiError('INVALID_DATE', 'Invalid date');
    expect(getAvailabilityErrorMessage(error)).toBe(
      'Please select a valid date.'
    );
  });

  it('returns appropriate message for INVALID_PARTY_SIZE', () => {
    const error = new ApiError('INVALID_PARTY_SIZE', 'Invalid party size');
    expect(getAvailabilityErrorMessage(error)).toBe(
      'Please select a valid party size.'
    );
  });

  it('returns appropriate message for SERVICE_UNAVAILABLE', () => {
    const error = new ApiError('SERVICE_UNAVAILABLE', 'Service unavailable');
    expect(getAvailabilityErrorMessage(error)).toBe(
      'Availability service is temporarily unavailable. Please try again.'
    );
  });

  it('returns appropriate message for NetworkError', () => {
    const error = new NetworkError();
    expect(getAvailabilityErrorMessage(error)).toBe(
      'Unable to load times. Please check your connection and try again.'
    );
  });

  it('returns generic message for unknown errors', () => {
    const error = new Error('Unknown error');
    expect(getAvailabilityErrorMessage(error)).toBe(
      'Something went wrong. Please try again.'
    );
  });
});
