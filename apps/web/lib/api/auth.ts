import type { RegistrationFormValues, LoginFormValues } from '@/lib/validations/auth';

/**
 * API base URL - reads from environment or defaults to localhost
 */
const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

/**
 * Custom API Error class for handling backend errors
 */
export class ApiError extends Error {
  constructor(
    public code: string,
    message: string,
    public details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * Network error class for handling connection issues
 */
export class NetworkError extends Error {
  constructor(message = 'Unable to connect to the server. Please check your internet connection.') {
    super(message);
    this.name = 'NetworkError';
  }
}

/**
 * Registration response type
 */
interface RegisterResponse {
  user: {
    id: string;
    email: string;
    name: string;
  };
  message: string;
}

/**
 * Register a new user (AC4)
 *
 * @param data - Registration form values
 * @returns Promise that resolves on success
 * @throws ApiError for backend errors
 * @throws NetworkError for connection issues
 */
export async function registerUser(data: RegistrationFormValues): Promise<RegisterResponse> {
  try {
    const response = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    });

    const responseData = await response.json();

    if (!response.ok) {
      // Handle backend error responses
      const errorCode = responseData.error?.code || 'UNKNOWN_ERROR';
      const errorMessage = responseData.error?.message || 'Registration failed';
      const errorDetails = responseData.error?.details;

      throw new ApiError(errorCode, errorMessage, errorDetails);
    }

    return responseData;
  } catch (error) {
    // Re-throw ApiError as-is
    if (error instanceof ApiError) {
      throw error;
    }

    // Handle network/fetch errors
    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new NetworkError();
    }

    // Re-throw unknown errors
    throw error;
  }
}

/**
 * Get user-friendly error message (AC6)
 *
 * Maps API error codes to user-friendly messages.
 * Security: Error messages should NOT reveal which field was wrong
 * (e.g., don't say "wrong password" - say "invalid credentials")
 */
export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.code) {
      // Registration errors
      case 'EMAIL_EXISTS':
      case 'USER_ALREADY_EXISTS':
        return 'An account with this email already exists. Try logging in instead.';
      case 'INVALID_EMAIL':
        return 'Please enter a valid email address.';
      case 'WEAK_PASSWORD':
        return 'Please choose a stronger password.';
      // Login errors (AC5: no sensitive info revealed)
      case 'INVALID_CREDENTIALS':
      case 'UNAUTHORIZED':
        return 'Invalid email or password. Please try again.';
      case 'ACCOUNT_LOCKED':
        return 'Your account has been locked due to too many failed attempts. Please try again later.';
      case 'EMAIL_NOT_VERIFIED':
        return 'Please verify your email address before logging in.';
      // Common errors
      case 'VALIDATION_ERROR':
        return error.message || 'Please check your input and try again.';
      case 'RATE_LIMITED':
        return 'Too many attempts. Please wait a moment and try again.';
      default:
        return error.message || 'Something went wrong. Please try again.';
    }
  }

  if (error instanceof NetworkError) {
    return error.message;
  }

  // Generic fallback
  return 'Something went wrong. Please try again.';
}

/**
 * Login user (AC3)
 *
 * @param data - Login form values (email, password)
 * @returns Promise with access token
 * @throws ApiError for backend errors (INVALID_CREDENTIALS, etc.)
 * @throws NetworkError for connection issues
 */
/**
 * Admin login - authenticate platform admin (AC1, AC4, AC5)
 *
 * @param data - Login form values with optional 2FA code
 * @returns Promise that resolves with access token or requires2FA flag
 * @throws ApiError for backend errors (invalid credentials, insufficient permissions)
 * @throws NetworkError for connection issues
 */
export async function loginAdmin(data: LoginFormValues & { twoFactorCode?: string }): Promise<
  | { accessToken: string }
  | { requires2FA: true; user: any }
> {
  try {
    const response = await fetch(`${API_BASE}/api/v1/auth/admin/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include', // Include cookies for refresh token handling
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));

      // Handle specific admin authentication errors
      if (response.status === 403) {
        throw new ApiError(
          'INSUFFICIENT_PERMISSIONS',
          'Access denied: admin role required',
          errorData
        );
      }

      if (response.status === 401) {
        throw new ApiError(
          'INVALID_CREDENTIALS',
          'Invalid email or password',
          errorData
        );
      }

      if (response.status === 429) {
        throw new ApiError(
          'RATE_LIMIT_EXCEEDED',
          errorData.message || 'Too many login attempts. Please try again later.',
          errorData
        );
      }

      throw new ApiError(
        'ADMIN_LOGIN_FAILED',
        errorData.message || 'Admin login failed',
        errorData
      );
    }

    const result = await response.json();

    // Handle 2FA requirement response
    if (result.requires2FA) {
      return {
        requires2FA: true as const,
        user: result.user,
      };
    }

    if (!result.accessToken) {
      throw new ApiError('INVALID_RESPONSE', 'Invalid response from server');
    }

    return result;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }

    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new NetworkError();
    }

    throw new ApiError('UNKNOWN_ERROR', 'An unexpected error occurred');
  }
}

export async function loginUser(data: LoginFormValues): Promise<{ accessToken: string }> {
  try {
    const response = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include', // Include cookies for refresh token
      body: JSON.stringify(data),
    });

    const responseData = await response.json();

    if (!response.ok) {
      const errorCode = responseData.error?.code || 'UNKNOWN_ERROR';
      const errorMessage = responseData.error?.message || 'Login failed';
      throw new ApiError(errorCode, errorMessage);
    }

    return responseData;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new NetworkError();
    }
    throw error;
  }
}

/**
 * Logout user (AC6)
 *
 * Calls the logout endpoint to clear the httpOnly refresh token cookie.
 * The local auth state should be cleared separately via the auth context.
 *
 * @throws ApiError for backend errors
 * @throws NetworkError for connection issues
 */
export async function logoutUser(): Promise<void> {
  try {
    const response = await fetch(`${API_BASE}/auth/logout`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include', // Include cookies to clear refresh token
    });

    if (!response.ok) {
      const responseData = await response.json();
      const errorCode = responseData.error?.code || 'LOGOUT_FAILED';
      const errorMessage = responseData.error?.message || 'Logout failed';
      throw new ApiError(errorCode, errorMessage);
    }
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new NetworkError();
    }
    throw error;
  }
}

// ============================================================================
// Guest Token API Functions (Story 2.12)
// ============================================================================

/**
 * Guest token validation response
 */
export interface ValidateGuestTokenResponse {
  valid: boolean;
  payload?: {
    email: string;
    name: string;
    reservationId: string;
    expiresAt: string;
  };
}

/**
 * Guest token error response
 */
export interface GuestTokenErrorResponse {
  error: {
    code: 'GUEST_TOKEN_EXPIRED' | 'GUEST_TOKEN_INVALID' | 'GUEST_TOKEN_MALFORMED';
    message: string;
  };
}

/**
 * Guest reservation response
 */
export interface GuestReservation {
  id: string;
  confirmationCode: string;
  restaurant: {
    id: string;
    name: string;
    address?: string;
    phone?: string;
  };
  slotStart: string;
  slotEnd?: string;
  partySize: number;
  status: 'pending' | 'confirmed' | 'cancelled' | 'completed' | 'no_show';
  guestInfo: {
    name: string;
    email: string;
    phone: string;
  };
  specialRequests?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Validate a guest token (AC5, AC8)
 *
 * @param token - The guest JWT token from URL
 * @returns Promise with validation result and payload if valid
 * @throws ApiError for invalid/expired tokens
 * @throws NetworkError for connection issues
 */
export async function validateGuestToken(token: string): Promise<ValidateGuestTokenResponse> {
  try {
    const response = await fetch(`${API_BASE}/auth/guest/validate/${encodeURIComponent(token)}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    const responseData = await response.json();

    if (!response.ok) {
      const errorCode = responseData.error?.code || 'GUEST_TOKEN_INVALID';
      const errorMessage = responseData.error?.message || 'Invalid guest token';
      throw new ApiError(errorCode, errorMessage);
    }

    return responseData;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new NetworkError();
    }
    throw error;
  }
}

/**
 * Get guest reservation by token (AC5)
 *
 * @param token - The guest JWT token
 * @returns Promise with reservation details
 * @throws ApiError for invalid token or reservation not found
 * @throws NetworkError for connection issues
 */
export async function getGuestReservation(token: string): Promise<GuestReservation> {
  try {
    const response = await fetch(`${API_BASE}/reservations/guest/${encodeURIComponent(token)}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    const responseData = await response.json();

    if (!response.ok) {
      const errorCode = responseData.error?.code || 'RESERVATION_NOT_FOUND';
      const errorMessage = responseData.error?.message || 'Reservation not found';
      throw new ApiError(errorCode, errorMessage);
    }

    return responseData.reservation || responseData;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new NetworkError();
    }
    throw error;
  }
}

/**
 * Update guest reservation data
 */
export interface UpdateGuestReservationData {
  slotStart?: string;
  partySize?: number;
  specialRequests?: string;
}

/**
 * Update a guest reservation (AC5)
 *
 * @param token - The guest JWT token
 * @param data - The fields to update
 * @returns Promise with updated reservation
 * @throws ApiError for invalid token or update failure
 * @throws NetworkError for connection issues
 */
export async function updateGuestReservation(
  token: string,
  data: UpdateGuestReservationData
): Promise<GuestReservation> {
  try {
    const response = await fetch(`${API_BASE}/reservations/guest/${encodeURIComponent(token)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    });

    const responseData = await response.json();

    if (!response.ok) {
      const errorCode = responseData.error?.code || 'UPDATE_FAILED';
      const errorMessage = responseData.error?.message || 'Failed to update reservation';
      throw new ApiError(errorCode, errorMessage);
    }

    return responseData.reservation || responseData;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new NetworkError();
    }
    throw error;
  }
}

/**
 * Cancel a guest reservation (AC5)
 *
 * @param token - The guest JWT token
 * @returns Promise that resolves on success
 * @throws ApiError for invalid token or cancellation failure
 * @throws NetworkError for connection issues
 */
export async function cancelGuestReservation(token: string): Promise<void> {
  try {
    const response = await fetch(`${API_BASE}/reservations/guest/${encodeURIComponent(token)}/cancel`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const responseData = await response.json();
      const errorCode = responseData.error?.code || 'CANCELLATION_FAILED';
      const errorMessage = responseData.error?.message || 'Failed to cancel reservation';
      throw new ApiError(errorCode, errorMessage);
    }
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new NetworkError();
    }
    throw error;
  }
}

/**
 * Get user-friendly error message for guest token errors (AC6)
 */
export function getGuestTokenErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'GUEST_TOKEN_EXPIRED':
        return 'This link has expired. Please contact the restaurant directly to manage your reservation.';
      case 'GUEST_TOKEN_INVALID':
        return 'This link is invalid. Please check the link or contact the restaurant.';
      case 'GUEST_TOKEN_MALFORMED':
        return 'This link appears to be corrupted. Please contact the restaurant directly.';
      case 'RESERVATION_NOT_FOUND':
        return 'Reservation not found. It may have been cancelled.';
      case 'UPDATE_FAILED':
        return 'Unable to update your reservation. Please try again or contact the restaurant.';
      case 'CANCELLATION_FAILED':
        return 'Unable to cancel your reservation. Please contact the restaurant directly.';
      default:
        return error.message || 'Something went wrong. Please try again.';
    }
  }

  if (error instanceof NetworkError) {
    return 'Unable to connect to the server. Please check your internet connection and try again.';
  }

  return 'Something went wrong. Please try again.';
}
