/**
 * Booking Error Types and Mapping Tests (Story 4.13 - Task 1)
 *
 * Tests for comprehensive error types and user-friendly message mapping.
 */

import {
  BookingErrorCode,
  BookingErrorInfo,
  getBookingErrorInfo,
  getBookingErrorMessage,
  isSlotConflictError,
  isNetworkError,
  isServerError,
  isValidationError,
  getAlternativesFromError,
} from '@/lib/types/booking-errors';
import { ApiError, NetworkError } from '@/lib/api/auth';
import { SlotConflictApiError } from '@/lib/api/reservation';

describe('Booking Error Types (Story 4.13 - Task 1)', () => {
  describe('getBookingErrorInfo', () => {
    it('returns correct info for SLOT_NOT_AVAILABLE error code', () => {
      const info = getBookingErrorInfo('SLOT_NOT_AVAILABLE');

      expect(info).toBeDefined();
      expect(info.message).toBe('This time is no longer available.');
      expect(info.action).toBe('Select an alternative time below.');
      expect(info.type).toBe('conflict');
    });

    it('returns correct info for SLOT_HELD_BY_ANOTHER error code', () => {
      const info = getBookingErrorInfo('SLOT_HELD_BY_ANOTHER');

      expect(info).toBeDefined();
      expect(info.message).toBe('Someone is currently booking this time.');
      expect(info.action).toBe('Try again in a moment or choose another time.');
      expect(info.type).toBe('conflict');
    });

    it('returns correct info for NETWORK_ERROR code', () => {
      const info = getBookingErrorInfo('NETWORK_ERROR');

      expect(info).toBeDefined();
      expect(info.message).toBe('Connection lost.');
      expect(info.action).toBe('Your slot is held. Please check your connection and try again.');
      expect(info.type).toBe('network');
    });

    it('returns correct info for TIMEOUT error code', () => {
      const info = getBookingErrorInfo('TIMEOUT');

      expect(info).toBeDefined();
      expect(info.message).toBe('Request timed out.');
      expect(info.action).toBe('Please try again.');
      expect(info.type).toBe('network');
    });

    it('returns correct info for INTERNAL_ERROR code', () => {
      const info = getBookingErrorInfo('INTERNAL_ERROR');

      expect(info).toBeDefined();
      expect(info.message).toBe('Something went wrong on our end.');
      expect(info.action).toBe('Please try again or contact support.');
      expect(info.type).toBe('server');
    });

    it('returns correct info for VALIDATION_ERROR code', () => {
      const info = getBookingErrorInfo('VALIDATION_ERROR');

      expect(info).toBeDefined();
      expect(info.message).toBe('Please check your details.');
      expect(info.action).toBe('Correct the highlighted fields and try again.');
      expect(info.type).toBe('validation');
    });

    it('returns correct info for INVALID_PARTY_SIZE code', () => {
      const info = getBookingErrorInfo('INVALID_PARTY_SIZE');

      expect(info).toBeDefined();
      expect(info.message).toBe('Party size not available for this time.');
      expect(info.action).toBe('Try a different time or adjust your party size.');
      expect(info.type).toBe('validation');
    });

    it('returns correct info for RESTAURANT_NOT_FOUND code', () => {
      const info = getBookingErrorInfo('RESTAURANT_NOT_FOUND');

      expect(info).toBeDefined();
      expect(info.message).toBe('Restaurant not found.');
      expect(info.action).toBe('It may have been removed. Please search again.');
      expect(info.type).toBe('not_found');
    });

    it('returns correct info for RESTAURANT_UNAVAILABLE code', () => {
      const info = getBookingErrorInfo('RESTAURANT_UNAVAILABLE');

      expect(info).toBeDefined();
      expect(info.message).toBe('This restaurant is not accepting reservations.');
      expect(info.action).toBe('Check back later or try another restaurant.');
      expect(info.type).toBe('not_found');
    });

    it('returns correct info for RATE_LIMITED code', () => {
      const info = getBookingErrorInfo('RATE_LIMITED');

      expect(info).toBeDefined();
      expect(info.message).toBe('Too many attempts.');
      expect(info.action).toBe('Please wait a moment before trying again.');
      expect(info.type).toBe('rate_limit');
    });

    it('returns default info for UNKNOWN_ERROR code', () => {
      const info = getBookingErrorInfo('UNKNOWN_ERROR');

      expect(info).toBeDefined();
      expect(info.message).toBe('Something went wrong.');
      expect(info.action).toBe('Please try again.');
      expect(info.type).toBe('unknown');
    });

    it('returns default info for unrecognized error codes', () => {
      const info = getBookingErrorInfo('SOME_RANDOM_CODE' as BookingErrorCode);

      expect(info).toBeDefined();
      expect(info.message).toBe('Something went wrong.');
      expect(info.action).toBe('Please try again.');
      expect(info.type).toBe('unknown');
    });
  });

  describe('getBookingErrorMessage', () => {
    it('returns full message with action for SlotConflictApiError', () => {
      const error = new SlotConflictApiError('Slot not available', []);
      const message = getBookingErrorMessage(error);

      expect(message.message).toBe('This time is no longer available.');
      expect(message.action).toBe('Select an alternative time below.');
    });

    it('returns full message with action for ApiError with known code', () => {
      const error = new ApiError('RATE_LIMITED', 'Too many requests');
      const message = getBookingErrorMessage(error);

      expect(message.message).toBe('Too many attempts.');
      expect(message.action).toBe('Please wait a moment before trying again.');
    });

    it('returns network message for NetworkError', () => {
      const error = new NetworkError();
      const message = getBookingErrorMessage(error);

      expect(message.message).toBe('Connection lost.');
      expect(message.action).toBe('Your slot is held. Please check your connection and try again.');
    });

    it('returns default message for unknown error types', () => {
      const error = new Error('Random error');
      const message = getBookingErrorMessage(error);

      expect(message.message).toBe('Something went wrong.');
      expect(message.action).toBe('Please try again.');
    });

    it('returns default message for null/undefined', () => {
      const message = getBookingErrorMessage(null);

      expect(message.message).toBe('Something went wrong.');
      expect(message.action).toBe('Please try again.');
    });
  });

  describe('Error type guards', () => {
    describe('isSlotConflictError', () => {
      it('returns true for SlotConflictApiError', () => {
        const error = new SlotConflictApiError('Slot taken', []);
        expect(isSlotConflictError(error)).toBe(true);
      });

      it('returns true for ApiError with SLOT_NOT_AVAILABLE code', () => {
        const error = new ApiError('SLOT_NOT_AVAILABLE', 'Slot taken');
        expect(isSlotConflictError(error)).toBe(true);
      });

      it('returns true for ApiError with SLOT_HELD_BY_ANOTHER code', () => {
        const error = new ApiError('SLOT_HELD_BY_ANOTHER', 'Being booked');
        expect(isSlotConflictError(error)).toBe(true);
      });

      it('returns false for other ApiError codes', () => {
        const error = new ApiError('VALIDATION_ERROR', 'Invalid');
        expect(isSlotConflictError(error)).toBe(false);
      });

      it('returns false for NetworkError', () => {
        const error = new NetworkError();
        expect(isSlotConflictError(error)).toBe(false);
      });
    });

    describe('isNetworkError', () => {
      it('returns true for NetworkError', () => {
        const error = new NetworkError();
        expect(isNetworkError(error)).toBe(true);
      });

      it('returns true for ApiError with NETWORK_ERROR code', () => {
        const error = new ApiError('NETWORK_ERROR', 'No connection');
        expect(isNetworkError(error)).toBe(true);
      });

      it('returns true for ApiError with TIMEOUT code', () => {
        const error = new ApiError('TIMEOUT', 'Request timed out');
        expect(isNetworkError(error)).toBe(true);
      });

      it('returns false for other errors', () => {
        const error = new ApiError('VALIDATION_ERROR', 'Invalid');
        expect(isNetworkError(error)).toBe(false);
      });
    });

    describe('isServerError', () => {
      it('returns true for ApiError with INTERNAL_ERROR code', () => {
        const error = new ApiError('INTERNAL_ERROR', 'Server error');
        expect(isServerError(error)).toBe(true);
      });

      it('returns true for ApiError with SERVICE_UNAVAILABLE code', () => {
        const error = new ApiError('SERVICE_UNAVAILABLE', 'Service down');
        expect(isServerError(error)).toBe(true);
      });

      it('returns false for other errors', () => {
        const error = new ApiError('VALIDATION_ERROR', 'Invalid');
        expect(isServerError(error)).toBe(false);
      });
    });

    describe('isValidationError', () => {
      it('returns true for ApiError with VALIDATION_ERROR code', () => {
        const error = new ApiError('VALIDATION_ERROR', 'Invalid input');
        expect(isValidationError(error)).toBe(true);
      });

      it('returns true for ApiError with INVALID_PARTY_SIZE code', () => {
        const error = new ApiError('INVALID_PARTY_SIZE', 'Too many people');
        expect(isValidationError(error)).toBe(true);
      });

      it('returns false for other errors', () => {
        const error = new ApiError('SLOT_NOT_AVAILABLE', 'Slot taken');
        expect(isValidationError(error)).toBe(false);
      });
    });

    describe('getAlternativesFromError', () => {
      const mockAlternatives = [
        { slotStart: '2025-12-07T18:00:00Z', slotEnd: '2025-12-07T20:00:00Z', availableTables: 3 },
        { slotStart: '2025-12-07T18:30:00Z', slotEnd: '2025-12-07T20:30:00Z', availableTables: 2 },
      ];

      it('returns alternatives from SlotConflictApiError', () => {
        const error = new SlotConflictApiError('Slot not available', mockAlternatives);
        const alternatives = getAlternativesFromError(error);

        expect(alternatives).toHaveLength(2);
        expect(alternatives[0].slotStart).toBe('2025-12-07T18:00:00Z');
        expect(alternatives[1].slotStart).toBe('2025-12-07T18:30:00Z');
      });

      it('returns empty array for SlotConflictApiError with no alternatives', () => {
        const error = new SlotConflictApiError('Slot not available', []);
        const alternatives = getAlternativesFromError(error);

        expect(alternatives).toEqual([]);
      });

      it('returns empty array for ApiError', () => {
        const error = new ApiError('SLOT_NOT_AVAILABLE', 'Slot taken');
        const alternatives = getAlternativesFromError(error);

        expect(alternatives).toEqual([]);
      });

      it('returns empty array for NetworkError', () => {
        const error = new NetworkError();
        const alternatives = getAlternativesFromError(error);

        expect(alternatives).toEqual([]);
      });

      it('returns empty array for generic Error', () => {
        const error = new Error('Random error');
        const alternatives = getAlternativesFromError(error);

        expect(alternatives).toEqual([]);
      });

      it('returns empty array for null/undefined', () => {
        expect(getAlternativesFromError(null)).toEqual([]);
        expect(getAlternativesFromError(undefined)).toEqual([]);
      });
    });
  });

  describe('All error codes have corresponding messages (AC1)', () => {
    const allErrorCodes: BookingErrorCode[] = [
      'SLOT_NOT_AVAILABLE',
      'SLOT_HELD_BY_ANOTHER',
      'NETWORK_ERROR',
      'TIMEOUT',
      'INTERNAL_ERROR',
      'SERVICE_UNAVAILABLE',
      'VALIDATION_ERROR',
      'INVALID_PARTY_SIZE',
      'RESTAURANT_NOT_FOUND',
      'RESTAURANT_UNAVAILABLE',
      'RATE_LIMITED',
      'UNAUTHORIZED',
      'SLOT_IN_PAST',
      'UNKNOWN_ERROR',
    ];

    it.each(allErrorCodes)('error code %s has a defined message and action', (code) => {
      const info = getBookingErrorInfo(code);

      expect(info.message).toBeTruthy();
      expect(info.message.length).toBeGreaterThan(0);
      expect(info.action).toBeTruthy();
      expect(info.action.length).toBeGreaterThan(0);
      expect(info.type).toBeTruthy();
    });

    it('all error messages are user-friendly (no technical codes)', () => {
      allErrorCodes.forEach((code) => {
        const info = getBookingErrorInfo(code);

        // Messages should not contain technical terms
        expect(info.message).not.toMatch(/error code/i);
        expect(info.message).not.toMatch(/exception/i);
        expect(info.message).not.toMatch(/\b500\b|\b404\b|\b409\b/);
        expect(info.action).not.toMatch(/error code/i);
      });
    });

    it('all error messages are actionable (contain guidance)', () => {
      allErrorCodes.forEach((code) => {
        const info = getBookingErrorInfo(code);

        // Actions should contain actionable words
        const actionableWords = ['try', 'select', 'check', 'wait', 'contact', 'search', 'adjust', 'correct'];
        const hasActionableWord = actionableWords.some((word) =>
          info.action.toLowerCase().includes(word)
        );

        expect(hasActionableWord).toBe(true);
      });
    });
  });
});
