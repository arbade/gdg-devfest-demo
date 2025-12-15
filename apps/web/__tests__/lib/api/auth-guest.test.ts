import {
  validateGuestToken,
  getGuestReservation,
  updateGuestReservation,
  cancelGuestReservation,
  getGuestTokenErrorMessage,
  ApiError,
  NetworkError,
} from '@/lib/api/auth';

// Mock fetch globally
const mockFetch = jest.fn();
global.fetch = mockFetch;

describe('Guest Token API Functions (Story 2.12)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('validateGuestToken', () => {
    it('should return valid response for valid token', async () => {
      const mockResponse = {
        valid: true,
        payload: {
          email: 'guest@example.com',
          name: 'John Guest',
          reservationId: 'res-123',
          expiresAt: '2025-02-15T10:00:00Z',
        },
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const result = await validateGuestToken('valid-token');

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/v1/auth/guest/validate/valid-token'),
        expect.objectContaining({ method: 'GET' })
      );
      expect(result).toEqual(mockResponse);
    });

    it('should throw ApiError for invalid token', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: async () => ({
          error: {
            code: 'GUEST_TOKEN_INVALID',
            message: 'Token is invalid',
          },
        }),
      });

      await expect(validateGuestToken('invalid-token')).rejects.toThrow(ApiError);
    });

    it('should throw ApiError for expired token', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: async () => ({
          error: {
            code: 'GUEST_TOKEN_EXPIRED',
            message: 'Token has expired',
          },
        }),
      });

      await expect(validateGuestToken('expired-token')).rejects.toThrow(ApiError);
    });

    it('should throw NetworkError on fetch failure', async () => {
      mockFetch.mockRejectedValueOnce(new TypeError('fetch failed'));

      await expect(validateGuestToken('token')).rejects.toThrow(NetworkError);
    });

    it('should encode token in URL', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ valid: true }),
      });

      await validateGuestToken('token+with/special=chars');

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('token%2Bwith%2Fspecial%3Dchars'),
        expect.any(Object)
      );
    });
  });

  describe('getGuestReservation', () => {
    const mockReservation = {
      id: 'res-123',
      confirmationCode: 'ABC123',
      restaurant: { id: 'rest-1', name: 'Test Restaurant' },
      slotStart: '2025-01-15T19:00:00Z',
      partySize: 4,
      status: 'confirmed',
      guestInfo: {
        name: 'John Guest',
        email: 'guest@example.com',
        phone: '+1234567890',
      },
      createdAt: '2025-01-01T10:00:00Z',
      updatedAt: '2025-01-01T10:00:00Z',
    };

    it('should return reservation for valid token', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ reservation: mockReservation }),
      });

      const result = await getGuestReservation('valid-token');

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/v1/reservations/guest/valid-token'),
        expect.objectContaining({ method: 'GET' })
      );
      expect(result).toEqual(mockReservation);
    });

    it('should handle response without reservation wrapper', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockReservation,
      });

      const result = await getGuestReservation('valid-token');

      expect(result).toEqual(mockReservation);
    });

    it('should throw ApiError for not found reservation', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: async () => ({
          error: {
            code: 'RESERVATION_NOT_FOUND',
            message: 'Reservation not found',
          },
        }),
      });

      await expect(getGuestReservation('invalid-token')).rejects.toThrow(ApiError);
    });
  });

  describe('updateGuestReservation', () => {
    const mockUpdatedReservation = {
      id: 'res-123',
      confirmationCode: 'ABC123',
      restaurant: { id: 'rest-1', name: 'Test Restaurant' },
      slotStart: '2025-01-16T20:00:00Z',
      partySize: 6,
      status: 'confirmed',
      guestInfo: {
        name: 'John Guest',
        email: 'guest@example.com',
        phone: '+1234567890',
      },
      createdAt: '2025-01-01T10:00:00Z',
      updatedAt: '2025-01-05T10:00:00Z',
    };

    it('should update reservation with new data', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ reservation: mockUpdatedReservation }),
      });

      const updateData = {
        slotStart: '2025-01-16T20:00:00Z',
        partySize: 6,
      };

      const result = await updateGuestReservation('valid-token', updateData);

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/v1/reservations/guest/valid-token'),
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify(updateData),
        })
      );
      expect(result).toEqual(mockUpdatedReservation);
    });

    it('should throw ApiError for update failure', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: async () => ({
          error: {
            code: 'UPDATE_FAILED',
            message: 'Update failed',
          },
        }),
      });

      await expect(
        updateGuestReservation('token', { partySize: 10 })
      ).rejects.toThrow(ApiError);
    });
  });

  describe('cancelGuestReservation', () => {
    it('should cancel reservation successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true }),
      });

      await expect(cancelGuestReservation('valid-token')).resolves.toBeUndefined();

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/v1/reservations/guest/valid-token/cancel'),
        expect.objectContaining({ method: 'POST' })
      );
    });

    it('should throw ApiError for cancellation failure', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: async () => ({
          error: {
            code: 'CANCELLATION_FAILED',
            message: 'Cannot cancel reservation',
          },
        }),
      });

      await expect(cancelGuestReservation('token')).rejects.toThrow(ApiError);
    });
  });

  describe('getGuestTokenErrorMessage', () => {
    it('should return friendly message for GUEST_TOKEN_EXPIRED', () => {
      const error = new ApiError('GUEST_TOKEN_EXPIRED', 'Token expired');

      const message = getGuestTokenErrorMessage(error);

      expect(message).toContain('expired');
      expect(message).toContain('contact the restaurant');
    });

    it('should return friendly message for GUEST_TOKEN_INVALID', () => {
      const error = new ApiError('GUEST_TOKEN_INVALID', 'Token invalid');

      const message = getGuestTokenErrorMessage(error);

      expect(message).toContain('invalid');
    });

    it('should return friendly message for GUEST_TOKEN_MALFORMED', () => {
      const error = new ApiError('GUEST_TOKEN_MALFORMED', 'Token malformed');

      const message = getGuestTokenErrorMessage(error);

      expect(message).toContain('corrupted');
    });

    it('should return friendly message for RESERVATION_NOT_FOUND', () => {
      const error = new ApiError('RESERVATION_NOT_FOUND', 'Not found');

      const message = getGuestTokenErrorMessage(error);

      expect(message).toContain('not found');
    });

    it('should return friendly message for UPDATE_FAILED', () => {
      const error = new ApiError('UPDATE_FAILED', 'Update failed');

      const message = getGuestTokenErrorMessage(error);

      expect(message).toContain('update');
    });

    it('should return friendly message for CANCELLATION_FAILED', () => {
      const error = new ApiError('CANCELLATION_FAILED', 'Cancel failed');

      const message = getGuestTokenErrorMessage(error);

      expect(message).toContain('cancel');
    });

    it('should return friendly message for NetworkError', () => {
      const error = new NetworkError();

      const message = getGuestTokenErrorMessage(error);

      expect(message).toContain('connect');
    });

    it('should return generic message for unknown error', () => {
      const error = new Error('Unknown error');

      const message = getGuestTokenErrorMessage(error);

      expect(message).toContain('Something went wrong');
    });
  });
});
