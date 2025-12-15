/**
 * useBookingAnalytics Hook (Story 4.14)
 *
 * React hook for tracking booking funnel events with automatic
 * session management and abandonment detection.
 *
 * @module hooks/useBookingAnalytics
 */

'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  generateSessionId,
  trackBookingStarted,
  trackSlotSelected as trackSlotSelectedFn,
  trackCheckoutStarted as trackCheckoutStartedFn,
  trackBookingCompleted as trackBookingCompletedFn,
  trackBookingAbandoned as trackBookingAbandonedFn,
  type BookingStep,
  type AbandonmentReason,
} from '@/lib/analytics/booking-analytics';

/**
 * Options for useBookingAnalytics hook
 */
export interface UseBookingAnalyticsOptions {
  /** Restaurant UUID */
  restaurantId: string;
  /** Restaurant display name */
  restaurantName: string;
  /** Initial party size (default: 2) */
  initialPartySize?: number;
}

/**
 * Return type for useBookingAnalytics hook
 */
export interface UseBookingAnalyticsReturn {
  /** Unique session ID for this booking flow */
  sessionId: string;
  /** Track slot selection event */
  trackSlotSelected: (slotTime: string, date: string, partySize: number) => void;
  /** Track checkout started event */
  trackCheckoutStarted: (slotTime: string, partySize: number, holdId?: string) => void;
  /** Track booking completed event */
  trackBookingCompleted: (
    reservationId: string,
    confirmationCode: string,
    partySize: number,
    slotTime: string
  ) => void;
  /** Track booking abandoned event (manual) */
  trackAbandoned: (step: BookingStep, reason: AbandonmentReason) => void;
  /** Set current step for abandonment tracking */
  setCurrentStep: (step: BookingStep) => void;
}

/**
 * Hook for tracking booking funnel analytics (Story 4.14)
 *
 * Automatically:
 * - Generates a unique session ID for the booking flow (AC7)
 * - Tracks booking_started on mount (AC1)
 * - Tracks booking_abandoned on unmount if not completed (AC5)
 * - Calculates duration for completed bookings (AC4)
 *
 * @example
 * ```tsx
 * function BookingModal({ restaurantId, restaurantName }) {
 *   const {
 *     sessionId,
 *     trackSlotSelected,
 *     trackCheckoutStarted,
 *     trackBookingCompleted,
 *     setCurrentStep,
 *   } = useBookingAnalytics({ restaurantId, restaurantName });
 *
 *   const handleSlotClick = (slot) => {
 *     trackSlotSelected(slot.startTime, slot.date, partySize);
 *   };
 *
 *   const handleProceed = () => {
 *     setCurrentStep('guest_details');
 *     trackCheckoutStarted(selectedSlot, partySize, holdId);
 *   };
 *
 *   const handleSuccess = (reservation) => {
 *     trackBookingCompleted(
 *       reservation.id,
 *       reservation.confirmationCode,
 *       partySize,
 *       selectedSlot
 *     );
 *   };
 * }
 * ```
 */
export function useBookingAnalytics(
  options: UseBookingAnalyticsOptions
): UseBookingAnalyticsReturn {
  const { restaurantId, restaurantName, initialPartySize = 2 } = options;

  // Generate session ID once on mount (AC7)
  const [sessionId] = useState(() => generateSessionId());

  // Track start time for duration calculation
  const startTimeRef = useRef(Date.now());

  // Track current step for abandonment
  const currentStepRef = useRef<BookingStep>('slot_selection');

  // Track if booking_started has been fired
  const hasTrackedStartRef = useRef(false);

  // Track if booking was completed (to prevent abandonment tracking)
  const hasCompletedRef = useRef(false);

  // Track booking_started on mount (AC1)
  useEffect(() => {
    if (!hasTrackedStartRef.current) {
      trackBookingStarted({
        restaurant_id: restaurantId,
        restaurant_name: restaurantName,
        party_size: initialPartySize,
        session_id: sessionId,
      });
      hasTrackedStartRef.current = true;
    }
  }, [restaurantId, restaurantName, initialPartySize, sessionId]);

  // Track abandonment on unmount if not completed (AC5)
  // NOTE: Empty dependency array is intentional - we want this cleanup to run
  // only on unmount with the latest ref values, not on every re-render.
  // The refs (hasCompletedRef, currentStepRef, startTimeRef) maintain current
  // values without triggering re-runs, and restaurantId/sessionId are stable.
  useEffect(() => {
    return () => {
      if (!hasCompletedRef.current) {
        trackBookingAbandonedFn({
          restaurant_id: restaurantId,
          step: currentStepRef.current,
          reason: 'user_closed',
          session_id: sessionId,
          time_spent_ms: Date.now() - startTimeRef.current,
        });
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Track slot selection (AC2)
  const trackSlotSelected = useCallback(
    (slotTime: string, date: string, partySize: number) => {
      trackSlotSelectedFn({
        restaurant_id: restaurantId,
        slot_time: slotTime,
        party_size: partySize,
        session_id: sessionId,
        date_selected: date,
      });
    },
    [restaurantId, sessionId]
  );

  // Track checkout started (AC3)
  const trackCheckoutStarted = useCallback(
    (slotTime: string, partySize: number, holdId?: string) => {
      trackCheckoutStartedFn({
        restaurant_id: restaurantId,
        slot_time: slotTime,
        party_size: partySize,
        session_id: sessionId,
        hold_id: holdId,
      });
    },
    [restaurantId, sessionId]
  );

  // Track booking completed (AC4)
  const trackBookingCompleted = useCallback(
    (
      reservationId: string,
      confirmationCode: string,
      partySize: number,
      slotTime: string
    ) => {
      // Mark as completed to prevent abandonment tracking
      hasCompletedRef.current = true;

      const bookingDurationMs = Date.now() - startTimeRef.current;

      trackBookingCompletedFn({
        restaurant_id: restaurantId,
        reservation_id: reservationId,
        confirmation_code: confirmationCode,
        party_size: partySize,
        slot_time: slotTime,
        session_id: sessionId,
        booking_duration_ms: bookingDurationMs,
      });
    },
    [restaurantId, sessionId]
  );

  // Track abandoned (manual) (AC5)
  const trackAbandoned = useCallback(
    (step: BookingStep, reason: AbandonmentReason) => {
      // Mark as completed to prevent double tracking on unmount
      hasCompletedRef.current = true;

      trackBookingAbandonedFn({
        restaurant_id: restaurantId,
        step,
        reason,
        session_id: sessionId,
        time_spent_ms: Date.now() - startTimeRef.current,
      });
    },
    [restaurantId, sessionId]
  );

  // Set current step for abandonment tracking
  const setCurrentStep = useCallback((step: BookingStep) => {
    currentStepRef.current = step;
  }, []);

  return {
    sessionId,
    trackSlotSelected,
    trackCheckoutStarted,
    trackBookingCompleted,
    trackAbandoned,
    setCurrentStep,
  };
}
