'use client';

import { useCallback, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/auth-context';
import {
  createReservation,
  getReservationErrorMessage,
  SlotConflictApiError,
  type CreateReservationInput,
  type ReservationResponse,
  type AlternativeSlot,
} from '@/lib/api/reservation';
import {
  showBookingSuccessToast,
  showBookingWarningToast,
  showBookingErrorToast,
} from '@/lib/booking-toast';

/**
 * State for create reservation operation
 */
export interface CreateReservationState {
  /** Whether a reservation is being created */
  isLoading: boolean;
  /** Error message if creation failed */
  error: string | null;
  /** Created reservation data on success */
  reservation: ReservationResponse | null;
  /** Alternative slots if requested slot was unavailable (409 conflict) */
  alternatives: AlternativeSlot[] | null;
  /** Whether there was a slot conflict */
  hasConflict: boolean;
}

/**
 * Return type for useCreateReservation hook
 */
export interface UseCreateReservationReturn extends CreateReservationState {
  /**
   * Create a new reservation
   * @param input - Reservation data
   * @returns Promise resolving to true on success, false on error
   */
  createReservation: (input: CreateReservationInput) => Promise<boolean>;
  /**
   * Clear error and conflict state
   */
  clearError: () => void;
  /**
   * Clear all state (for form reset)
   */
  reset: () => void;
  /**
   * Select an alternative slot and retry booking
   * @param slot - The alternative slot to book
   * @param originalInput - The original reservation input (will use new slotStart)
   * @returns Promise resolving to true on success, false on error
   */
  selectAlternative: (
    slot: AlternativeSlot,
    originalInput: Omit<CreateReservationInput, 'slotStart'>
  ) => Promise<boolean>;
}

/**
 * Hook for creating reservations (Story 4.5)
 *
 * Features:
 * - Handles successful reservation creation with navigation to confirmation
 * - Handles 409 conflict responses with alternative slot suggestions
 * - Provides error handling with user-friendly messages
 * - Supports both authenticated and guest checkout flows
 * - Integrates with sonner toast for feedback
 *
 * @returns Create reservation state and operations
 *
 * @example
 * ```tsx
 * const { createReservation, isLoading, error, alternatives, hasConflict } = useCreateReservation();
 *
 * const handleSubmit = async (data: CreateReservationInput) => {
 *   const success = await createReservation(data);
 *   if (success) {
 *     // Will auto-navigate to confirmation page
 *   } else if (hasConflict && alternatives) {
 *     // Show alternatives to user
 *   }
 * };
 * ```
 */
export function useCreateReservation(): UseCreateReservationReturn {
  const { accessToken } = useAuth();
  const router = useRouter();

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reservation, setReservation] = useState<ReservationResponse | null>(null);
  const [alternatives, setAlternatives] = useState<AlternativeSlot[] | null>(null);
  const [hasConflict, setHasConflict] = useState(false);

  /**
   * Clear error and conflict state
   */
  const clearError = useCallback(() => {
    setError(null);
    setAlternatives(null);
    setHasConflict(false);
  }, []);

  /**
   * Clear all state
   */
  const reset = useCallback(() => {
    setIsLoading(false);
    setError(null);
    setReservation(null);
    setAlternatives(null);
    setHasConflict(false);
  }, []);

  /**
   * Create a new reservation
   */
  const handleCreateReservation = useCallback(
    async (input: CreateReservationInput): Promise<boolean> => {
      setIsLoading(true);
      setError(null);
      setAlternatives(null);
      setHasConflict(false);

      try {
        const response = await createReservation(input, accessToken ?? undefined);

        setReservation(response.data);

        // Navigate to confirmation page first (Task 3.4)
        const confirmationPath = `/reservations/confirmation/${response.data.id}`;
        router.push(confirmationPath);

        // Enhanced success toast with haptic feedback and action (Story 4.9)
        // Note: onViewDetails navigates to the same confirmation page in case
        // user dismisses/misses the automatic navigation
        showBookingSuccessToast({
          confirmationCode: response.data.confirmationCode,
          restaurantName: response.data.restaurant.name,
          reservationId: response.data.id,
          onViewDetails: () => router.push(confirmationPath),
        });

        return true;
      } catch (err) {
        // Handle slot conflict with alternatives (AC3, Task 3.3)
        // Check by name for better testability with mocks
        if (
          err instanceof SlotConflictApiError ||
          (err instanceof Error && err.name === 'SlotConflictApiError')
        ) {
          const conflictErr = err as SlotConflictApiError;
          setHasConflict(true);
          setAlternatives(conflictErr.alternatives);
          setError(getReservationErrorMessage(err));

          // Show warning toast with alternatives hint (Story 4.9)
          showBookingWarningToast(
            'Time slot unavailable',
            conflictErr.alternatives.length > 0
              ? 'Please select an alternative time slot.'
              : 'No alternative slots available at this time.'
          );

          return false;
        }

        // Handle other errors with haptic feedback (Story 4.9)
        const errorMessage = getReservationErrorMessage(err);
        setError(errorMessage);
        showBookingErrorToast('Reservation failed', errorMessage);

        return false;
      } finally {
        setIsLoading(false);
      }
    },
    [accessToken, router]
  );

  /**
   * Select an alternative slot and retry booking
   */
  const selectAlternative = useCallback(
    async (
      slot: AlternativeSlot,
      originalInput: Omit<CreateReservationInput, 'slotStart'>
    ): Promise<boolean> => {
      const newInput: CreateReservationInput = {
        ...originalInput,
        slotStart: slot.slotStart,
      };

      return handleCreateReservation(newInput);
    },
    [handleCreateReservation]
  );

  return {
    isLoading,
    error,
    reservation,
    alternatives,
    hasConflict,
    createReservation: handleCreateReservation,
    clearError,
    reset,
    selectAlternative,
  };
}
