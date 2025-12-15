/**
 * Error-related type definitions
 * @module @repo/shared-types/errors
 */

/**
 * Application error codes
 */
export enum ErrorCode {
  // Generic errors (1xxx)
  UNKNOWN_ERROR = 'ERR_1000',
  VALIDATION_ERROR = 'ERR_1001',
  NOT_FOUND = 'ERR_1002',
  CONFLICT = 'ERR_1003',
  RATE_LIMITED = 'ERR_1004',
  SERVICE_UNAVAILABLE = 'ERR_1005',

  // Authentication errors (2xxx)
  UNAUTHORIZED = 'ERR_2000',
  INVALID_CREDENTIALS = 'ERR_2001',
  TOKEN_EXPIRED = 'ERR_2002',
  TOKEN_INVALID = 'ERR_2003',
  REFRESH_TOKEN_EXPIRED = 'ERR_2004',
  EMAIL_NOT_VERIFIED = 'ERR_2005',
  ACCOUNT_DISABLED = 'ERR_2006',
  PASSWORD_TOO_WEAK = 'ERR_2007',

  // Authorization errors (3xxx)
  FORBIDDEN = 'ERR_3000',
  INSUFFICIENT_PERMISSIONS = 'ERR_3001',
  RESOURCE_ACCESS_DENIED = 'ERR_3002',

  // User errors (4xxx)
  USER_NOT_FOUND = 'ERR_4000',
  USER_ALREADY_EXISTS = 'ERR_4001',
  EMAIL_ALREADY_REGISTERED = 'ERR_4002',
  INVALID_PASSWORD_RESET_TOKEN = 'ERR_4003',
  PASSWORD_RESET_EXPIRED = 'ERR_4004',

  // Restaurant errors (5xxx)
  RESTAURANT_NOT_FOUND = 'ERR_5000',
  RESTAURANT_INACTIVE = 'ERR_5001',
  RESTAURANT_CLOSED = 'ERR_5002',
  TABLE_NOT_FOUND = 'ERR_5003',
  TABLE_UNAVAILABLE = 'ERR_5004',

  // Reservation errors (6xxx)
  RESERVATION_NOT_FOUND = 'ERR_6000',
  RESERVATION_ALREADY_CANCELLED = 'ERR_6001',
  RESERVATION_CANNOT_BE_MODIFIED = 'ERR_6002',
  SLOT_NOT_AVAILABLE = 'ERR_6003',
  SLOT_HOLD_EXPIRED = 'ERR_6004',
  PARTY_SIZE_INVALID = 'ERR_6005',
  BOOKING_TOO_FAR_AHEAD = 'ERR_6006',
  CANCELLATION_DEADLINE_PASSED = 'ERR_6007',
  DOUBLE_BOOKING_DETECTED = 'ERR_6008',

  // Waitlist errors (7xxx)
  WAITLIST_ENTRY_NOT_FOUND = 'ERR_7000',
  ALREADY_ON_WAITLIST = 'ERR_7001',
  WAITLIST_FULL = 'ERR_7002',

  // External service errors (8xxx)
  EMAIL_SEND_FAILED = 'ERR_8000',
  SMS_SEND_FAILED = 'ERR_8001',
  PAYMENT_FAILED = 'ERR_8002',
  EXTERNAL_SERVICE_ERROR = 'ERR_8003',
}

/**
 * Error code to HTTP status mapping
 */
export const ERROR_HTTP_STATUS: Record<ErrorCode, number> = {
  [ErrorCode.UNKNOWN_ERROR]: 500,
  [ErrorCode.VALIDATION_ERROR]: 400,
  [ErrorCode.NOT_FOUND]: 404,
  [ErrorCode.CONFLICT]: 409,
  [ErrorCode.RATE_LIMITED]: 429,
  [ErrorCode.SERVICE_UNAVAILABLE]: 503,

  [ErrorCode.UNAUTHORIZED]: 401,
  [ErrorCode.INVALID_CREDENTIALS]: 401,
  [ErrorCode.TOKEN_EXPIRED]: 401,
  [ErrorCode.TOKEN_INVALID]: 401,
  [ErrorCode.REFRESH_TOKEN_EXPIRED]: 401,
  [ErrorCode.EMAIL_NOT_VERIFIED]: 403,
  [ErrorCode.ACCOUNT_DISABLED]: 403,
  [ErrorCode.PASSWORD_TOO_WEAK]: 400,

  [ErrorCode.FORBIDDEN]: 403,
  [ErrorCode.INSUFFICIENT_PERMISSIONS]: 403,
  [ErrorCode.RESOURCE_ACCESS_DENIED]: 403,

  [ErrorCode.USER_NOT_FOUND]: 404,
  [ErrorCode.USER_ALREADY_EXISTS]: 409,
  [ErrorCode.EMAIL_ALREADY_REGISTERED]: 409,
  [ErrorCode.INVALID_PASSWORD_RESET_TOKEN]: 400,
  [ErrorCode.PASSWORD_RESET_EXPIRED]: 400,

  [ErrorCode.RESTAURANT_NOT_FOUND]: 404,
  [ErrorCode.RESTAURANT_INACTIVE]: 400,
  [ErrorCode.RESTAURANT_CLOSED]: 400,
  [ErrorCode.TABLE_NOT_FOUND]: 404,
  [ErrorCode.TABLE_UNAVAILABLE]: 400,

  [ErrorCode.RESERVATION_NOT_FOUND]: 404,
  [ErrorCode.RESERVATION_ALREADY_CANCELLED]: 400,
  [ErrorCode.RESERVATION_CANNOT_BE_MODIFIED]: 400,
  [ErrorCode.SLOT_NOT_AVAILABLE]: 409,
  [ErrorCode.SLOT_HOLD_EXPIRED]: 410,
  [ErrorCode.PARTY_SIZE_INVALID]: 400,
  [ErrorCode.BOOKING_TOO_FAR_AHEAD]: 400,
  [ErrorCode.CANCELLATION_DEADLINE_PASSED]: 400,
  [ErrorCode.DOUBLE_BOOKING_DETECTED]: 409,

  [ErrorCode.WAITLIST_ENTRY_NOT_FOUND]: 404,
  [ErrorCode.ALREADY_ON_WAITLIST]: 409,
  [ErrorCode.WAITLIST_FULL]: 400,

  [ErrorCode.EMAIL_SEND_FAILED]: 502,
  [ErrorCode.SMS_SEND_FAILED]: 502,
  [ErrorCode.PAYMENT_FAILED]: 502,
  [ErrorCode.EXTERNAL_SERVICE_ERROR]: 502,
};

/**
 * Default error messages
 */
export const ERROR_MESSAGES: Record<ErrorCode, string> = {
  [ErrorCode.UNKNOWN_ERROR]: 'An unexpected error occurred',
  [ErrorCode.VALIDATION_ERROR]: 'Validation failed',
  [ErrorCode.NOT_FOUND]: 'Resource not found',
  [ErrorCode.CONFLICT]: 'Resource conflict',
  [ErrorCode.RATE_LIMITED]: 'Too many requests',
  [ErrorCode.SERVICE_UNAVAILABLE]: 'Service temporarily unavailable',

  [ErrorCode.UNAUTHORIZED]: 'Authentication required',
  [ErrorCode.INVALID_CREDENTIALS]: 'Invalid email or password',
  [ErrorCode.TOKEN_EXPIRED]: 'Access token has expired',
  [ErrorCode.TOKEN_INVALID]: 'Invalid access token',
  [ErrorCode.REFRESH_TOKEN_EXPIRED]: 'Refresh token has expired',
  [ErrorCode.EMAIL_NOT_VERIFIED]: 'Email address not verified',
  [ErrorCode.ACCOUNT_DISABLED]: 'Account has been disabled',
  [ErrorCode.PASSWORD_TOO_WEAK]: 'Password does not meet requirements',

  [ErrorCode.FORBIDDEN]: 'Access denied',
  [ErrorCode.INSUFFICIENT_PERMISSIONS]: 'Insufficient permissions',
  [ErrorCode.RESOURCE_ACCESS_DENIED]: 'Access to resource denied',

  [ErrorCode.USER_NOT_FOUND]: 'User not found',
  [ErrorCode.USER_ALREADY_EXISTS]: 'User already exists',
  [ErrorCode.EMAIL_ALREADY_REGISTERED]: 'Email is already registered',
  [ErrorCode.INVALID_PASSWORD_RESET_TOKEN]: 'Invalid password reset token',
  [ErrorCode.PASSWORD_RESET_EXPIRED]: 'Password reset link has expired',

  [ErrorCode.RESTAURANT_NOT_FOUND]: 'Restaurant not found',
  [ErrorCode.RESTAURANT_INACTIVE]: 'Restaurant is not currently active',
  [ErrorCode.RESTAURANT_CLOSED]: 'Restaurant is closed',
  [ErrorCode.TABLE_NOT_FOUND]: 'Table not found',
  [ErrorCode.TABLE_UNAVAILABLE]: 'Table is not available',

  [ErrorCode.RESERVATION_NOT_FOUND]: 'Reservation not found',
  [ErrorCode.RESERVATION_ALREADY_CANCELLED]: 'Reservation is already cancelled',
  [ErrorCode.RESERVATION_CANNOT_BE_MODIFIED]: 'Reservation cannot be modified',
  [ErrorCode.SLOT_NOT_AVAILABLE]: 'Requested time slot is not available',
  [ErrorCode.SLOT_HOLD_EXPIRED]: 'Slot hold has expired',
  [ErrorCode.PARTY_SIZE_INVALID]: 'Invalid party size',
  [ErrorCode.BOOKING_TOO_FAR_AHEAD]: 'Cannot book this far in advance',
  [ErrorCode.CANCELLATION_DEADLINE_PASSED]: 'Cancellation deadline has passed',
  [ErrorCode.DOUBLE_BOOKING_DETECTED]: 'Double booking detected',

  [ErrorCode.WAITLIST_ENTRY_NOT_FOUND]: 'Waitlist entry not found',
  [ErrorCode.ALREADY_ON_WAITLIST]: 'Already on the waitlist',
  [ErrorCode.WAITLIST_FULL]: 'Waitlist is full',

  [ErrorCode.EMAIL_SEND_FAILED]: 'Failed to send email',
  [ErrorCode.SMS_SEND_FAILED]: 'Failed to send SMS',
  [ErrorCode.PAYMENT_FAILED]: 'Payment processing failed',
  [ErrorCode.EXTERNAL_SERVICE_ERROR]: 'External service error',
};

/**
 * Validation error detail
 */
export interface ValidationErrorDetail {
  /** Field path (e.g., "user.email") */
  field: string;
  /** Validation rule that failed */
  rule: string;
  /** Error message */
  message: string;
  /** Actual value (sanitized) */
  value?: unknown;
}

/**
 * Validation error response
 */
export interface ValidationErrorResponse {
  /** Error code */
  code: ErrorCode.VALIDATION_ERROR;
  /** Error message */
  message: string;
  /** Field-level errors */
  errors: ValidationErrorDetail[];
}

/**
 * Type guard to check if error is a validation error
 */
export function isValidationError(error: unknown): error is ValidationErrorResponse {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as ValidationErrorResponse).code === ErrorCode.VALIDATION_ERROR
  );
}

/**
 * Get HTTP status for an error code
 */
export function getHttpStatus(code: ErrorCode): number {
  return ERROR_HTTP_STATUS[code] ?? 500;
}

/**
 * Get default message for an error code
 */
export function getErrorMessage(code: ErrorCode): string {
  return ERROR_MESSAGES[code] ?? 'An error occurred';
}
