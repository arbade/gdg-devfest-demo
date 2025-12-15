/**
 * Booking Error Types and Mapping (Story 4.13 - Task 1)
 *
 * Comprehensive error types with user-friendly, actionable messages.
 * Follows UX principle: "Support, Don't Blame"
 *
 * Features:
 * - Specific error codes for all booking scenarios
 * - User-friendly messages (no technical jargon)
 * - Actionable recovery hints for each error
 * - Type guards for error categorization
 */

import { ApiError, NetworkError } from '@/lib/api/auth';
import { SlotConflictApiError } from '@/lib/api/reservation';

/**
 * All possible booking error codes
 */
export type BookingErrorCode =
  // Slot conflicts (409)
  | 'SLOT_NOT_AVAILABLE'
  | 'SLOT_HELD_BY_ANOTHER'
  // Network errors
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  // Server errors (5xx)
  | 'INTERNAL_ERROR'
  | 'SERVICE_UNAVAILABLE'
  // Validation errors (400)
  | 'VALIDATION_ERROR'
  | 'INVALID_PARTY_SIZE'
  // Not found errors (404)
  | 'RESTAURANT_NOT_FOUND'
  | 'RESTAURANT_UNAVAILABLE'
  // Rate limiting (429)
  | 'RATE_LIMITED'
  // Auth errors (401)
  | 'UNAUTHORIZED'
  // Time errors
  | 'SLOT_IN_PAST'
  // Default
  | 'UNKNOWN_ERROR';

/**
 * Error type categories for UI handling
 */
export type BookingErrorType =
  | 'conflict'
  | 'network'
  | 'server'
  | 'validation'
  | 'not_found'
  | 'rate_limit'
  | 'auth'
  | 'unknown';

/**
 * Complete error information with user-friendly message and action hint
 */
export interface BookingErrorInfo {
  /** User-friendly error message (non-technical) */
  message: string;
  /** Actionable recovery hint */
  action: string;
  /** Error category for UI handling */
  type: BookingErrorType;
}

/**
 * Error message mapping - user-friendly messages with actionable hints
 * AC1: Specific, actionable, non-technical
 */
const ERROR_INFO_MAP: Record<BookingErrorCode, BookingErrorInfo> = {
  // Slot conflicts
  SLOT_NOT_AVAILABLE: {
    message: 'This time is no longer available.',
    action: 'Select an alternative time below.',
    type: 'conflict',
  },
  SLOT_HELD_BY_ANOTHER: {
    message: 'Someone is currently booking this time.',
    action: 'Try again in a moment or choose another time.',
    type: 'conflict',
  },

  // Network errors
  NETWORK_ERROR: {
    message: 'Connection lost.',
    action: 'Your slot is held. Please check your connection and try again.',
    type: 'network',
  },
  TIMEOUT: {
    message: 'Request timed out.',
    action: 'Please try again.',
    type: 'network',
  },

  // Server errors
  INTERNAL_ERROR: {
    message: 'Something went wrong on our end.',
    action: 'Please try again or contact support.',
    type: 'server',
  },
  SERVICE_UNAVAILABLE: {
    message: 'Service temporarily unavailable.',
    action: 'Please try again in a few minutes.',
    type: 'server',
  },

  // Validation errors
  VALIDATION_ERROR: {
    message: 'Please check your details.',
    action: 'Correct the highlighted fields and try again.',
    type: 'validation',
  },
  INVALID_PARTY_SIZE: {
    message: 'Party size not available for this time.',
    action: 'Try a different time or adjust your party size.',
    type: 'validation',
  },

  // Not found errors
  RESTAURANT_NOT_FOUND: {
    message: 'Restaurant not found.',
    action: 'It may have been removed. Please search again.',
    type: 'not_found',
  },
  RESTAURANT_UNAVAILABLE: {
    message: 'This restaurant is not accepting reservations.',
    action: 'Check back later or try another restaurant.',
    type: 'not_found',
  },

  // Rate limiting
  RATE_LIMITED: {
    message: 'Too many attempts.',
    action: 'Please wait a moment before trying again.',
    type: 'rate_limit',
  },

  // Auth errors
  UNAUTHORIZED: {
    message: 'Please sign in to continue.',
    action: 'Try logging in or create an account to complete your reservation.',
    type: 'auth',
  },

  // Time errors
  SLOT_IN_PAST: {
    message: 'This time has already passed.',
    action: 'Please select a future time slot.',
    type: 'validation',
  },

  // Default
  UNKNOWN_ERROR: {
    message: 'Something went wrong.',
    action: 'Please try again.',
    type: 'unknown',
  },
};

/**
 * Get error information for a specific error code
 *
 * @param code - The booking error code
 * @returns BookingErrorInfo with message, action, and type
 */
export function getBookingErrorInfo(code: BookingErrorCode): BookingErrorInfo {
  return ERROR_INFO_MAP[code] || ERROR_INFO_MAP.UNKNOWN_ERROR;
}

/**
 * Get user-friendly error message and action from any error type
 *
 * Maps various error types (ApiError, NetworkError, SlotConflictApiError)
 * to user-friendly messages with recovery actions.
 *
 * @param error - Any error type
 * @returns BookingErrorInfo with message and action
 */
export function getBookingErrorMessage(error: unknown): BookingErrorInfo {
  // Handle SlotConflictApiError specifically
  if (error instanceof SlotConflictApiError) {
    return getBookingErrorInfo('SLOT_NOT_AVAILABLE');
  }

  // Handle NetworkError
  if (error instanceof NetworkError) {
    return getBookingErrorInfo('NETWORK_ERROR');
  }

  // Handle ApiError with specific codes
  if (error instanceof ApiError) {
    const code = error.code as BookingErrorCode;
    if (code in ERROR_INFO_MAP) {
      return getBookingErrorInfo(code);
    }
    return getBookingErrorInfo('UNKNOWN_ERROR');
  }

  // Default for unknown errors
  return getBookingErrorInfo('UNKNOWN_ERROR');
}

/**
 * Type guard: Check if error is a slot conflict error
 *
 * @param error - Any error type
 * @returns true if error indicates a slot conflict
 */
export function isSlotConflictError(error: unknown): boolean {
  if (error instanceof SlotConflictApiError) {
    return true;
  }

  if (error instanceof ApiError) {
    return error.code === 'SLOT_NOT_AVAILABLE' || error.code === 'SLOT_HELD_BY_ANOTHER';
  }

  return false;
}

/**
 * Type guard: Check if error is a network error
 *
 * @param error - Any error type
 * @returns true if error indicates a network issue
 */
export function isNetworkError(error: unknown): boolean {
  if (error instanceof NetworkError) {
    return true;
  }

  if (error instanceof ApiError) {
    return error.code === 'NETWORK_ERROR' || error.code === 'TIMEOUT';
  }

  return false;
}

/**
 * Type guard: Check if error is a server error (5xx)
 *
 * @param error - Any error type
 * @returns true if error indicates a server issue
 */
export function isServerError(error: unknown): boolean {
  if (error instanceof ApiError) {
    return error.code === 'INTERNAL_ERROR' || error.code === 'SERVICE_UNAVAILABLE';
  }

  return false;
}

/**
 * Type guard: Check if error is a validation error
 *
 * @param error - Any error type
 * @returns true if error indicates a validation issue
 */
export function isValidationError(error: unknown): boolean {
  if (error instanceof ApiError) {
    return error.code === 'VALIDATION_ERROR' || error.code === 'INVALID_PARTY_SIZE';
  }

  return false;
}

/**
 * Get alternatives from a slot conflict error
 *
 * @param error - Any error type
 * @returns Array of alternative slots, or empty array if not a conflict error
 */
export function getAlternativesFromError(error: unknown): SlotConflictApiError['alternatives'] {
  if (error instanceof SlotConflictApiError) {
    return error.alternatives;
  }

  return [];
}
