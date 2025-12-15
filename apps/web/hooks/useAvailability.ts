'use client';

import { useQuery } from '@tanstack/react-query';
import { ApiError, NetworkError } from '@/lib/api/auth';
import type { TimeSlotData } from '@/components/booking/TimeSlotGrid';

/**
 * API base URL for availability service
 */
const AVAILABILITY_API_BASE =
  process.env.NEXT_PUBLIC_AVAILABILITY_API_URL || 'http://localhost:3005';

/**
 * Availability API response
 */
export interface AvailabilityResponse {
  restaurantId: string;
  date: string;
  partySize: number;
  duration: number;
  slots: TimeSlotData[];
}

/**
 * Options for useAvailability hook
 */
export interface UseAvailabilityOptions {
  /** Restaurant ID to fetch availability for */
  restaurantId: string;
  /** Date in YYYY-MM-DD format */
  date: string;
  /** Party size */
  partySize: number;
  /** Session ID to exclude own held slots (optional) */
  sessionId?: string;
  /** Whether to enable the query */
  enabled?: boolean;
}

/**
 * Fetch availability from the API
 */
async function fetchAvailability({
  restaurantId,
  date,
  partySize,
  sessionId,
}: Omit<UseAvailabilityOptions, 'enabled'>): Promise<AvailabilityResponse> {
  const params = new URLSearchParams({
    date,
    partySize: String(partySize),
  });

  if (sessionId) {
    params.append('sessionId', sessionId);
  }

  try {
    const response = await fetch(
      `${AVAILABILITY_API_BASE}/api/v1/availability/${restaurantId}?${params}`,
      {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      }
    );

    const data = await response.json();

    if (!response.ok) {
      const errorCode = data.code || data.error?.code || 'FETCH_ERROR';
      const errorMessage =
        data.message || data.error?.message || 'Failed to fetch availability';
      throw new ApiError(errorCode, errorMessage);
    }

    return data;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new NetworkError('Unable to connect. Please check your connection.');
    }
    throw error;
  }
}

/**
 * useAvailability Hook (Story 4.6 - Task 5)
 *
 * Fetches time slot availability for a restaurant.
 *
 * Features:
 * - TanStack Query for server state management (ADR-005)
 * - Automatic refetching on date/party size change
 * - Loading and error states
 * - 30-second stale time (matches backend cache)
 * - Session ID support to exclude own held slots
 *
 * @param options - Availability query options
 * @returns Query result with availability data, loading, and error states
 */
export function useAvailability({
  restaurantId,
  date,
  partySize,
  sessionId,
  enabled = true,
}: UseAvailabilityOptions) {
  return useQuery({
    queryKey: ['availability', restaurantId, date, partySize, sessionId],
    queryFn: () =>
      fetchAvailability({
        restaurantId,
        date,
        partySize,
        sessionId,
      }),
    staleTime: 30000, // 30 seconds (matches backend cache)
    gcTime: 60000, // 1 minute garbage collection
    retry: 2,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 10000),
    enabled: enabled && !!restaurantId && !!date && partySize > 0,
    refetchOnWindowFocus: true, // Refetch when user comes back to tab
  });
}

/**
 * Get user-friendly error message for availability errors
 */
export function getAvailabilityErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'RESTAURANT_NOT_FOUND':
        return 'Restaurant not found. It may have been removed.';
      case 'INVALID_DATE':
        return 'Please select a valid date.';
      case 'INVALID_PARTY_SIZE':
        return 'Please select a valid party size.';
      case 'SERVICE_UNAVAILABLE':
        return 'Availability service is temporarily unavailable. Please try again.';
      default:
        return error.message || 'Unable to load availability. Please try again.';
    }
  }

  if (error instanceof NetworkError) {
    return 'Unable to load times. Please check your connection and try again.';
  }

  return 'Something went wrong. Please try again.';
}
