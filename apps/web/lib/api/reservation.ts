/**
 * Reservation API client functions (Story 4.5)
 * Handles reservation-related API calls
 */

import { ApiError, NetworkError } from './auth';

/**
 * API base URL - reads from environment or defaults to localhost
 */
const RESERVATION_API_BASE =
  process.env.NEXT_PUBLIC_RESERVATION_API_URL || 'http://localhost:3005';

/**
 * Guest information for reservation
 */
export interface GuestInfo {
  name: string;
  email: string;
  phone: string;
}

/**
 * Create reservation request payload
 */
export interface CreateReservationInput {
  restaurantId: string;
  slotStart: string;
  partySize: number;
  guestInfo: GuestInfo;
  specialRequests?: string;
}

/**
 * Restaurant summary in reservation response
 */
export interface ReservationRestaurant {
  id: string;
  name: string;
}

/**
 * Reservation response from API
 */
export interface ReservationResponse {
  id: string;
  confirmationCode: string;
  status: string;
  restaurant: ReservationRestaurant;
  slotStart: string;
  slotEnd: string;
  partySize: number;
  guestInfo: GuestInfo;
  specialRequests: string | null;
  source: string;
  createdAt: string;
}

/**
 * Successful create reservation response
 */
export interface CreateReservationResponse {
  success: true;
  data: ReservationResponse;
}

/**
 * Alternative slot suggestion
 */
export interface AlternativeSlot {
  slotStart: string;
  slotEnd: string;
  availableTables: number;
}

/**
 * Slot conflict error with alternatives
 */
export interface SlotConflictError {
  statusCode: 409;
  code: 'SLOT_NOT_AVAILABLE';
  message: string;
  alternatives: AlternativeSlot[];
}

/**
 * Custom error for slot conflicts with alternatives
 */
export class SlotConflictApiError extends ApiError {
  constructor(
    message: string,
    public alternatives: AlternativeSlot[]
  ) {
    super('SLOT_NOT_AVAILABLE', message, { alternatives });
    this.name = 'SlotConflictApiError';
  }
}

/**
 * Create a new reservation (AC1, AC2)
 *
 * @param input - Reservation creation data
 * @param accessToken - Optional JWT access token for authenticated users
 * @returns Promise with created reservation
 * @throws SlotConflictApiError when slot is no longer available (409)
 * @throws ApiError for other backend errors
 * @throws NetworkError for connection issues
 */
export async function createReservation(
  input: CreateReservationInput,
  accessToken?: string
): Promise<CreateReservationResponse> {
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    if (accessToken) {
      headers['Authorization'] = `Bearer ${accessToken}`;
    }

    const response = await fetch(`${RESERVATION_API_BASE}/api/v1/reservations`, {
      method: 'POST',
      headers,
      credentials: 'include',
      body: JSON.stringify(input),
    });

    const data = await response.json();

    // Handle slot conflict with alternatives (AC3)
    if (response.status === 409) {
      const errorData = data as SlotConflictError;
      throw new SlotConflictApiError(
        errorData.message || 'The requested time slot is no longer available',
        errorData.alternatives || []
      );
    }

    if (!response.ok) {
      const errorCode = data.code || data.error?.code || 'UNKNOWN_ERROR';
      const errorMessage =
        data.message || data.error?.message || 'Failed to create reservation';
      throw new ApiError(errorCode, errorMessage);
    }

    return data;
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
 * Create staff reservation request payload (Story 7.11)
 */
export interface CreateStaffReservationInput {
  restaurantId: string;
  slotStart: string;
  partySize: number;
  guestName: string;
  guestPhone: string;
  guestEmail?: string;
  specialRequests?: string;
  tableId?: string;
  source?: string;
}

/**
 * Create staff reservation (Story 7.11)
 */
export async function createStaffReservation(
  input: CreateStaffReservationInput,
  accessToken: string
): Promise<CreateReservationResponse> {
  try {
    const response = await fetch(`${RESERVATION_API_BASE}/api/v1/reservations/staff`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`,
      },
      credentials: 'include',
      body: JSON.stringify(input),
    });

    const data = await response.json();

    if (!response.ok) {
      const errorCode = data.code || data.error?.code || 'UNKNOWN_ERROR';
      const errorMessage =
        data.message || data.error?.message || 'Failed to create staff reservation';
      throw new ApiError(errorCode, errorMessage);
    }

    return data;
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
 * Update reservation request payload
 */
export interface UpdateReservationInput {
  slotStart?: string;
  partySize?: number;
  specialRequests?: string;
}

/**
 * Update reservation response
 */
export interface UpdateReservationResponse {
  success: true;
  data: ReservationResponse;
}

/**
 * Cancel reservation request payload
 */
export interface CancelReservationInput {
  reason?: string;
}

/**
 * Cancel reservation response
 */
export interface CancelReservationResponse {
  success: true;
  message: string;
  data: ReservationResponse;
}

/**
 * User reservations query parameters
 */
export interface GetUserReservationsParams {
  status?: 'pending' | 'confirmed' | 'all';
  limit?: number;
  offset?: number;
}

/**
 * User reservations response metadata
 */
export interface UserReservationsMeta {
  total: number;
  hasMore: boolean;
}

/**
 * User reservations response
 */
export interface GetUserReservationsResponse {
  success: true;
  data: ReservationResponse[];
  meta: UserReservationsMeta;
}

/**
 * Update an existing reservation (AC1, AC5)
 *
 * @param reservationId - ID of reservation to update
 * @param input - Updated reservation data
 * @param accessToken - JWT access token for authentication
 * @returns Promise with updated reservation
 * @throws ApiError for backend errors
 * @throws NetworkError for connection issues
 */
export async function updateReservation(
  reservationId: string,
  input: UpdateReservationInput,
  accessToken: string
): Promise<UpdateReservationResponse> {
  try {
    const response = await fetch(`${RESERVATION_API_BASE}/api/v1/reservations/${reservationId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`,
      },
      credentials: 'include',
      body: JSON.stringify(input),
    });

    const data = await response.json();

    if (!response.ok) {
      const errorCode = data.code || data.error?.code || 'UNKNOWN_ERROR';
      const errorMessage =
        data.message || data.error?.message || 'Failed to update reservation';
      throw new ApiError(errorCode, errorMessage);
    }

    return data;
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
 * Cancel an existing reservation (Story 6.4)
 *
 * @param reservationId - ID of reservation to cancel
 * @param input - Optional cancellation reason
 * @param accessToken - JWT access token for authenticated users or guest token
 * @returns Promise with cancellation confirmation
 * @throws ApiError for backend errors
 * @throws NetworkError for connection issues
 */
export async function cancelReservation(
  reservationId: string,
  input: CancelReservationInput,
  accessToken?: string
): Promise<CancelReservationResponse> {
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    if (accessToken) {
      headers['Authorization'] = `Bearer ${accessToken}`;
    }

    const response = await fetch(`${RESERVATION_API_BASE}/api/v1/reservations/${reservationId}`, {
      method: 'DELETE',
      headers,
      credentials: 'include',
      body: JSON.stringify(input),
    });

    const data = await response.json();

    if (!response.ok) {
      const errorCode = data.code || data.error?.code || 'UNKNOWN_ERROR';
      const errorMessage =
        data.message || data.error?.message || 'Failed to cancel reservation';
      throw new ApiError(errorCode, errorMessage);
    }

    return data;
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
 * Get user-friendly error message for reservation operations
 */
export function getReservationErrorMessage(error: unknown): string {
  if (error instanceof SlotConflictApiError) {
    return 'The requested time slot is no longer available. Please select an alternative time.';
  }

  if (error instanceof ApiError) {
    switch (error.code) {
      case 'SLOT_NOT_AVAILABLE':
        return 'The requested time slot is no longer available.';
      case 'RESTAURANT_NOT_FOUND':
        return 'Restaurant not found. It may have been removed.';
      case 'SLOT_IN_PAST':
        return 'Cannot create reservation for a past time slot.';
      case 'VALIDATION_ERROR':
        return 'Please check your reservation details and try again.';
      case 'UNAUTHORIZED':
        return 'Please log in to continue with your reservation.';
      case 'ACCESS_DENIED':
        return 'You do not have permission to cancel this reservation.';
      case 'RESERVATION_NOT_FOUND':
        return 'Reservation not found.';
      case 'ALREADY_CANCELLED':
        return 'This reservation has already been cancelled.';
      case 'CANNOT_CANCEL':
        return 'This reservation cannot be cancelled.';
      case 'RESERVATION_CANNOT_BE_MODIFIED':
        return 'This reservation cannot be cancelled due to its current status.';
      default:
        return error.message || 'Something went wrong. Please try again.';
    }
  }

  if (error instanceof NetworkError) {
    return 'Unable to connect to the server. Please check your internet connection.';
  }

  return 'Something went wrong. Please try again.';
}

/**
 * Get user's reservations (Story 6.5)
 *
 * @param params - Query parameters for filtering reservations
 * @param accessToken - JWT access token for authenticated users
 * @returns Promise with user's reservations and metadata
 * @throws ApiError for backend errors
 * @throws NetworkError for connection issues
 */
export async function getUserReservations(
  params: GetUserReservationsParams = {},
  accessToken: string
): Promise<GetUserReservationsResponse> {
  try {
    // Build query string from params
    const queryParams = new URLSearchParams();
    if (params.status) queryParams.append('status', params.status);
    if (params.limit !== undefined) queryParams.append('limit', params.limit.toString());
    if (params.offset !== undefined) queryParams.append('offset', params.offset.toString());

    const queryString = queryParams.toString();
    const url = `${RESERVATION_API_BASE}/api/v1/users/me/reservations${queryString ? `?${queryString}` : ''}`;

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`,
      },
      credentials: 'include',
    });

    const data = await response.json();

    if (!response.ok) {
      const errorCode = data.code || data.error?.code || 'UNKNOWN_ERROR';
      const errorMessage =
        data.message || data.error?.message || 'Failed to load reservations';
      throw new ApiError(errorCode, errorMessage);
    }

    return data;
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
