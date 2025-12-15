import { renderHook, act } from '@testing-library/react';
import { useCreateReservation } from '@/hooks/useCreateReservation';

// Mock sonner toast
jest.mock('sonner', () => ({
  toast: {
    success: jest.fn(),
    warning: jest.fn(),
    error: jest.fn(),
  },
}));

// Mock booking-toast utilities (Story 4.9)
const mockShowBookingSuccessToast = jest.fn();
const mockShowBookingWarningToast = jest.fn();
const mockShowBookingErrorToast = jest.fn();
jest.mock('@/lib/booking-toast', () => ({
  showBookingSuccessToast: (...args: unknown[]) => mockShowBookingSuccessToast(...args),
  showBookingWarningToast: (...args: unknown[]) => mockShowBookingWarningToast(...args),
  showBookingErrorToast: (...args: unknown[]) => mockShowBookingErrorToast(...args),
}));

// Mock next/navigation
const mockPush = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}));

// Mock auth context
const mockUseAuth = jest.fn();
jest.mock('@/lib/auth/auth-context', () => ({
  useAuth: () => mockUseAuth(),
}));

// Mock reservation API
const mockCreateReservation = jest.fn();

jest.mock('@/lib/api/reservation', () => {
  // Define classes inside the factory to avoid hoisting issues
  class SlotConflictApiError extends Error {
    code = 'SLOT_NOT_AVAILABLE';
    alternatives: Array<{ slotStart: string; slotEnd: string; availableTables: number }>;

    constructor(
      message: string,
      alternatives: Array<{ slotStart: string; slotEnd: string; availableTables: number }>
    ) {
      super(message);
      this.name = 'SlotConflictApiError';
      this.alternatives = alternatives;
    }
  }

  return {
    createReservation: (...args: unknown[]) => mockCreateReservation(...args),
    getReservationErrorMessage: (error: unknown) => {
      if (error instanceof Error && error.name === 'SlotConflictApiError') {
        return 'The requested time slot is no longer available. Please select an alternative time.';
      }
      if (error instanceof Error && 'code' in error) {
        const apiError = error as { code: string; message: string };
        switch (apiError.code) {
          case 'SLOT_NOT_AVAILABLE':
            return 'The requested time slot is no longer available.';
          case 'RESTAURANT_NOT_FOUND':
            return 'Restaurant not found. It may have been removed.';
          default:
            return apiError.message || 'Something went wrong. Please try again.';
        }
      }
      return 'Something went wrong. Please try again.';
    },
    SlotConflictApiError,
  };
});

// Test helper classes for creating errors in tests
class MockSlotConflictApiError extends Error {
  code = 'SLOT_NOT_AVAILABLE';
  alternatives: Array<{ slotStart: string; slotEnd: string; availableTables: number }>;

  constructor(
    message: string,
    alternatives: Array<{ slotStart: string; slotEnd: string; availableTables: number }>
  ) {
    super(message);
    this.name = 'SlotConflictApiError';
    this.alternatives = alternatives;
  }
}

class MockApiError extends Error {
  constructor(
    public code: string,
    message: string
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface CreateReservationInput {
  restaurantId: string;
  slotStart: string;
  partySize: number;
  guestInfo: {
    name: string;
    email: string;
    phone: string;
  };
  specialRequests?: string;
}

interface AlternativeSlot {
  slotStart: string;
  slotEnd: string;
  availableTables: number;
}

describe('useCreateReservation', () => {
  const mockAccessToken = 'test-access-token';
  const mockRestaurantId = '550e8400-e29b-41d4-a716-446655440000';
  const mockReservationId = '550e8400-e29b-41d4-a716-446655440001';

  const mockInput: CreateReservationInput = {
    restaurantId: mockRestaurantId,
    slotStart: '2025-12-15T19:00:00.000Z',
    partySize: 4,
    guestInfo: {
      name: 'John Doe',
      email: 'john@example.com',
      phone: '+1234567890',
    },
    specialRequests: 'Window seat',
  };

  const mockReservationResponse = {
    success: true,
    data: {
      id: mockReservationId,
      confirmationCode: 'ABC123',
      status: 'confirmed',
      restaurant: {
        id: mockRestaurantId,
        name: 'The Olive Terrace',
      },
      slotStart: '2025-12-15T19:00:00.000Z',
      slotEnd: '2025-12-15T20:30:00.000Z',
      partySize: 4,
      guestInfo: {
        name: 'John Doe',
        email: 'john@example.com',
        phone: '+1234567890',
      },
      specialRequests: 'Window seat',
      source: 'web',
      createdAt: '2025-12-06T14:30:00.000Z',
    },
  };

  const mockAlternatives: AlternativeSlot[] = [
    {
      slotStart: '2025-12-15T18:30:00.000Z',
      slotEnd: '2025-12-15T20:00:00.000Z',
      availableTables: 2,
    },
    {
      slotStart: '2025-12-15T19:30:00.000Z',
      slotEnd: '2025-12-15T21:00:00.000Z',
      availableTables: 3,
    },
  ];

  beforeEach(() => {
    jest.clearAllMocks();
    mockUseAuth.mockReturnValue({
      isAuthenticated: true,
      accessToken: mockAccessToken,
    });
    mockCreateReservation.mockResolvedValue(mockReservationResponse);
    mockShowBookingSuccessToast.mockClear();
    mockShowBookingWarningToast.mockClear();
    mockShowBookingErrorToast.mockClear();
  });

  describe('initial state', () => {
    it('should initialize with default values', () => {
      const { result } = renderHook(() => useCreateReservation());

      expect(result.current.isLoading).toBe(false);
      expect(result.current.error).toBeNull();
      expect(result.current.reservation).toBeNull();
      expect(result.current.alternatives).toBeNull();
      expect(result.current.hasConflict).toBe(false);
    });
  });

  describe('createReservation', () => {
    it('should successfully create a reservation (AC1, AC2)', async () => {
      const { result } = renderHook(() => useCreateReservation());

      let success: boolean = false;
      await act(async () => {
        success = await result.current.createReservation(mockInput);
      });

      expect(success).toBe(true);
      expect(result.current.isLoading).toBe(false);
      expect(result.current.reservation).toEqual(mockReservationResponse.data);
      expect(result.current.error).toBeNull();
      expect(mockCreateReservation).toHaveBeenCalledWith(mockInput, mockAccessToken);

      // Verify navigation to confirmation page (Task 3.4)
      const expectedPath = `/reservations/confirmation/${mockReservationId}`;
      expect(mockPush).toHaveBeenCalledWith(expectedPath);

      // Verify enhanced success toast (Story 4.9)
      expect(mockShowBookingSuccessToast).toHaveBeenCalledWith({
        confirmationCode: 'ABC123',
        restaurantName: 'The Olive Terrace',
        reservationId: mockReservationId,
        onViewDetails: expect.any(Function),
      });

      // Verify toast action navigates to the same confirmation page (Issue #2 fix)
      const toastCall = mockShowBookingSuccessToast.mock.calls[0][0];
      toastCall.onViewDetails();
      expect(mockPush).toHaveBeenLastCalledWith(expectedPath);
    });

    it('should set isLoading while creating reservation', async () => {
      let resolvePromise: (value: typeof mockReservationResponse) => void;
      mockCreateReservation.mockImplementation(
        () =>
          new Promise((resolve) => {
            resolvePromise = resolve;
          })
      );

      const { result } = renderHook(() => useCreateReservation());

      // Start the request (but don't await it)
      act(() => {
        result.current.createReservation(mockInput);
      });

      // Check loading state immediately
      expect(result.current.isLoading).toBe(true);

      // Resolve the promise
      await act(async () => {
        resolvePromise!(mockReservationResponse);
      });

      // Should be done loading
      expect(result.current.isLoading).toBe(false);
    });

    it('should handle 409 slot conflict with alternatives (AC3, Task 3.3)', async () => {
      const conflictError = new MockSlotConflictApiError(
        'The requested time slot is no longer available',
        mockAlternatives
      );
      mockCreateReservation.mockRejectedValue(conflictError);

      const { result } = renderHook(() => useCreateReservation());

      let success: boolean = true;
      await act(async () => {
        success = await result.current.createReservation(mockInput);
      });

      expect(success).toBe(false);
      expect(result.current.hasConflict).toBe(true);
      expect(result.current.alternatives).toEqual(mockAlternatives);
      expect(result.current.error).toBe(
        'The requested time slot is no longer available. Please select an alternative time.'
      );

      // Verify warning toast (Story 4.9)
      expect(mockShowBookingWarningToast).toHaveBeenCalledWith(
        'Time slot unavailable',
        'Please select an alternative time slot.'
      );

      // Should not navigate
      expect(mockPush).not.toHaveBeenCalled();
    });

    it('should handle 409 conflict with no alternatives', async () => {
      const conflictError = new MockSlotConflictApiError(
        'The requested time slot is no longer available',
        []
      );
      mockCreateReservation.mockRejectedValue(conflictError);

      const { result } = renderHook(() => useCreateReservation());

      await act(async () => {
        await result.current.createReservation(mockInput);
      });

      expect(result.current.hasConflict).toBe(true);
      expect(result.current.alternatives).toEqual([]);

      // Verify toast shows no alternatives message (Story 4.9)
      expect(mockShowBookingWarningToast).toHaveBeenCalledWith(
        'Time slot unavailable',
        'No alternative slots available at this time.'
      );
    });

    it('should handle generic API errors', async () => {
      const apiError = new MockApiError('RESTAURANT_NOT_FOUND', 'Restaurant not found');
      mockCreateReservation.mockRejectedValue(apiError);

      const { result } = renderHook(() => useCreateReservation());

      let success: boolean = true;
      await act(async () => {
        success = await result.current.createReservation(mockInput);
      });

      expect(success).toBe(false);
      expect(result.current.error).toBe('Restaurant not found. It may have been removed.');
      expect(result.current.hasConflict).toBe(false);
      expect(result.current.alternatives).toBeNull();

      // Verify error toast with haptic feedback (Story 4.9 Issue #1 fix)
      expect(mockShowBookingErrorToast).toHaveBeenCalledWith(
        'Reservation failed',
        'Restaurant not found. It may have been removed.'
      );
    });

    it('should work for guest checkout (no access token)', async () => {
      mockUseAuth.mockReturnValue({
        isAuthenticated: false,
        accessToken: null,
      });

      const { result } = renderHook(() => useCreateReservation());

      await act(async () => {
        await result.current.createReservation(mockInput);
      });

      expect(mockCreateReservation).toHaveBeenCalledWith(mockInput, undefined);
    });
  });

  describe('selectAlternative', () => {
    it('should book with selected alternative slot', async () => {
      const { result } = renderHook(() => useCreateReservation());

      const originalInput = {
        restaurantId: mockRestaurantId,
        partySize: 4,
        guestInfo: mockInput.guestInfo,
        specialRequests: mockInput.specialRequests,
      };

      const alternativeSlot = mockAlternatives[0];

      await act(async () => {
        await result.current.selectAlternative(alternativeSlot, originalInput);
      });

      expect(mockCreateReservation).toHaveBeenCalledWith(
        {
          ...originalInput,
          slotStart: alternativeSlot.slotStart,
        },
        mockAccessToken
      );
    });
  });

  describe('clearError', () => {
    it('should clear error and conflict state', async () => {
      const conflictError = new MockSlotConflictApiError(
        'The requested time slot is no longer available',
        mockAlternatives
      );
      mockCreateReservation.mockRejectedValue(conflictError);

      const { result } = renderHook(() => useCreateReservation());

      await act(async () => {
        await result.current.createReservation(mockInput);
      });

      expect(result.current.hasConflict).toBe(true);
      expect(result.current.error).not.toBeNull();

      act(() => {
        result.current.clearError();
      });

      expect(result.current.error).toBeNull();
      expect(result.current.alternatives).toBeNull();
      expect(result.current.hasConflict).toBe(false);
    });
  });

  describe('reset', () => {
    it('should reset all state', async () => {
      const { result } = renderHook(() => useCreateReservation());

      await act(async () => {
        await result.current.createReservation(mockInput);
      });

      expect(result.current.reservation).not.toBeNull();

      act(() => {
        result.current.reset();
      });

      expect(result.current.isLoading).toBe(false);
      expect(result.current.error).toBeNull();
      expect(result.current.reservation).toBeNull();
      expect(result.current.alternatives).toBeNull();
      expect(result.current.hasConflict).toBe(false);
    });
  });
});
