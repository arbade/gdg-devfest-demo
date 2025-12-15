/**
 * Tests for useBookingAnalytics Hook (Story 4.14)
 *
 * Tests cover:
 * - Session ID generation on mount (AC7)
 * - booking_started tracking on mount (AC1)
 * - Tracking method exposure (AC1-5)
 * - Abandonment tracking on unmount (AC5)
 * - Duration calculation (AC4)
 */

import { renderHook, act } from '@testing-library/react';
import { useBookingAnalytics } from '@/hooks/useBookingAnalytics';
import { BookingAnalyticsService } from '@/lib/analytics/booking-analytics';

// UUID v4 regex pattern
const UUID_V4_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe('useBookingAnalytics', () => {
  let mockTransport: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    // Reset singleton for clean tests
    BookingAnalyticsService.resetInstance();
    // Set up mock transport
    mockTransport = jest.fn();
    BookingAnalyticsService.getInstance().setTransport(mockTransport);
  });

  const defaultOptions = {
    restaurantId: 'rest_123',
    restaurantName: 'The Olive Terrace',
    initialPartySize: 2,
  };

  describe('Session ID (AC7)', () => {
    it('generates a valid UUID v4 session ID on mount', () => {
      const { result } = renderHook(() => useBookingAnalytics(defaultOptions));

      expect(result.current.sessionId).toMatch(UUID_V4_REGEX);
    });

    it('maintains the same session ID across re-renders', () => {
      const { result, rerender } = renderHook(() => useBookingAnalytics(defaultOptions));

      const initialSessionId = result.current.sessionId;
      rerender();
      rerender();
      rerender();

      expect(result.current.sessionId).toBe(initialSessionId);
    });

    it('generates a new session ID for each new hook instance', () => {
      const { result: result1 } = renderHook(() => useBookingAnalytics(defaultOptions));
      // Reset to simulate new booking
      BookingAnalyticsService.resetInstance();
      mockTransport = jest.fn();
      BookingAnalyticsService.getInstance().setTransport(mockTransport);

      const { result: result2 } = renderHook(() => useBookingAnalytics(defaultOptions));

      expect(result1.current.sessionId).not.toBe(result2.current.sessionId);
    });
  });

  describe('booking_started Event (AC1)', () => {
    it('tracks booking_started on mount', () => {
      renderHook(() => useBookingAnalytics(defaultOptions));

      expect(mockTransport).toHaveBeenCalledWith(
        expect.objectContaining({
          event_type: 'booking_started',
          restaurant_id: 'rest_123',
          restaurant_name: 'The Olive Terrace',
          party_size: 2,
        })
      );
    });

    it('uses initial party size from options', () => {
      renderHook(() =>
        useBookingAnalytics({
          ...defaultOptions,
          initialPartySize: 6,
        })
      );

      expect(mockTransport).toHaveBeenCalledWith(
        expect.objectContaining({
          event_type: 'booking_started',
          party_size: 6,
        })
      );
    });

    it('defaults party size to 2 if not provided', () => {
      renderHook(() =>
        useBookingAnalytics({
          restaurantId: 'rest_123',
          restaurantName: 'Test Restaurant',
        })
      );

      expect(mockTransport).toHaveBeenCalledWith(
        expect.objectContaining({
          event_type: 'booking_started',
          party_size: 2,
        })
      );
    });

    it('only tracks booking_started once even on re-render', () => {
      const { rerender } = renderHook(() => useBookingAnalytics(defaultOptions));

      rerender();
      rerender();

      const bookingStartedCalls = mockTransport.mock.calls.filter(
        (call) => call[0].event_type === 'booking_started'
      );
      expect(bookingStartedCalls).toHaveLength(1);
    });
  });

  describe('trackSlotSelected (AC2)', () => {
    it('exposes trackSlotSelected method', () => {
      const { result } = renderHook(() => useBookingAnalytics(defaultOptions));

      expect(typeof result.current.trackSlotSelected).toBe('function');
    });

    it('tracks slot_selected with correct data', () => {
      const { result } = renderHook(() => useBookingAnalytics(defaultOptions));

      act(() => {
        result.current.trackSlotSelected('2025-12-08T19:00:00Z', '2025-12-08', 4);
      });

      expect(mockTransport).toHaveBeenCalledWith(
        expect.objectContaining({
          event_type: 'slot_selected',
          restaurant_id: 'rest_123',
          slot_time: '2025-12-08T19:00:00Z',
          date_selected: '2025-12-08',
          party_size: 4,
        })
      );
    });

    it('uses the same session ID for slot_selected', () => {
      const { result } = renderHook(() => useBookingAnalytics(defaultOptions));
      const sessionId = result.current.sessionId;

      act(() => {
        result.current.trackSlotSelected('2025-12-08T19:00:00Z', '2025-12-08', 4);
      });

      expect(mockTransport).toHaveBeenCalledWith(
        expect.objectContaining({
          event_type: 'slot_selected',
          session_id: sessionId,
        })
      );
    });
  });

  describe('trackCheckoutStarted (AC3)', () => {
    it('exposes trackCheckoutStarted method', () => {
      const { result } = renderHook(() => useBookingAnalytics(defaultOptions));

      expect(typeof result.current.trackCheckoutStarted).toBe('function');
    });

    it('tracks checkout_started with correct data', () => {
      const { result } = renderHook(() => useBookingAnalytics(defaultOptions));

      act(() => {
        result.current.trackCheckoutStarted('2025-12-08T19:00:00Z', 4);
      });

      expect(mockTransport).toHaveBeenCalledWith(
        expect.objectContaining({
          event_type: 'checkout_started',
          restaurant_id: 'rest_123',
          slot_time: '2025-12-08T19:00:00Z',
          party_size: 4,
        })
      );
    });

    it('includes hold_id when provided', () => {
      const { result } = renderHook(() => useBookingAnalytics(defaultOptions));

      act(() => {
        result.current.trackCheckoutStarted('2025-12-08T19:00:00Z', 4, 'hold_xyz');
      });

      expect(mockTransport).toHaveBeenCalledWith(
        expect.objectContaining({
          event_type: 'checkout_started',
          hold_id: 'hold_xyz',
        })
      );
    });
  });

  describe('trackBookingCompleted (AC4)', () => {
    it('exposes trackBookingCompleted method', () => {
      const { result } = renderHook(() => useBookingAnalytics(defaultOptions));

      expect(typeof result.current.trackBookingCompleted).toBe('function');
    });

    it('tracks booking_completed with correct data and duration', () => {
      const { result } = renderHook(() => useBookingAnalytics(defaultOptions));

      // Wait a bit to ensure duration > 0
      act(() => {
        result.current.trackBookingCompleted('res_456', 'ABC123', 4, '2025-12-08T19:00:00Z');
      });

      expect(mockTransport).toHaveBeenCalledWith(
        expect.objectContaining({
          event_type: 'booking_completed',
          restaurant_id: 'rest_123',
          reservation_id: 'res_456',
          confirmation_code: 'ABC123',
          party_size: 4,
          slot_time: '2025-12-08T19:00:00Z',
          booking_duration_ms: expect.any(Number),
        })
      );
    });

    it('calculates duration from mount to completion', () => {
      jest.useFakeTimers();
      const { result } = renderHook(() => useBookingAnalytics(defaultOptions));

      // Advance time by 30 seconds
      jest.advanceTimersByTime(30000);

      act(() => {
        result.current.trackBookingCompleted('res_456', 'ABC123', 4, '2025-12-08T19:00:00Z');
      });

      const completedEvent = mockTransport.mock.calls.find(
        (call) => call[0].event_type === 'booking_completed'
      )?.[0];

      expect(completedEvent.booking_duration_ms).toBeGreaterThanOrEqual(30000);
      jest.useRealTimers();
    });

    it('marks booking as completed to prevent abandonment tracking', () => {
      const { result, unmount } = renderHook(() => useBookingAnalytics(defaultOptions));

      act(() => {
        result.current.trackBookingCompleted('res_456', 'ABC123', 4, '2025-12-08T19:00:00Z');
      });

      // Unmount should NOT trigger abandoned event since booking completed
      unmount();

      const abandonedCalls = mockTransport.mock.calls.filter(
        (call) => call[0].event_type === 'booking_abandoned'
      );
      expect(abandonedCalls).toHaveLength(0);
    });
  });

  describe('trackAbandoned (AC5)', () => {
    it('exposes trackAbandoned method', () => {
      const { result } = renderHook(() => useBookingAnalytics(defaultOptions));

      expect(typeof result.current.trackAbandoned).toBe('function');
    });

    it('tracks booking_abandoned on unmount when not completed', () => {
      const { unmount } = renderHook(() => useBookingAnalytics(defaultOptions));

      unmount();

      expect(mockTransport).toHaveBeenCalledWith(
        expect.objectContaining({
          event_type: 'booking_abandoned',
          restaurant_id: 'rest_123',
          reason: 'user_closed',
        })
      );
    });

    it('includes time spent in booking flow', () => {
      jest.useFakeTimers();
      const { unmount } = renderHook(() => useBookingAnalytics(defaultOptions));

      // Advance time by 45 seconds
      jest.advanceTimersByTime(45000);

      unmount();

      const abandonedEvent = mockTransport.mock.calls.find(
        (call) => call[0].event_type === 'booking_abandoned'
      )?.[0];

      expect(abandonedEvent.time_spent_ms).toBeGreaterThanOrEqual(45000);
      jest.useRealTimers();
    });

    it('allows manual abandonment tracking with custom reason', () => {
      const { result } = renderHook(() => useBookingAnalytics(defaultOptions));

      act(() => {
        result.current.trackAbandoned('guest_details', 'slot_conflict');
      });

      expect(mockTransport).toHaveBeenCalledWith(
        expect.objectContaining({
          event_type: 'booking_abandoned',
          step: 'guest_details',
          reason: 'slot_conflict',
        })
      );
    });
  });

  describe('setCurrentStep', () => {
    it('exposes setCurrentStep method', () => {
      const { result } = renderHook(() => useBookingAnalytics(defaultOptions));

      expect(typeof result.current.setCurrentStep).toBe('function');
    });

    it('uses current step in abandonment tracking', () => {
      const { result, unmount } = renderHook(() => useBookingAnalytics(defaultOptions));

      act(() => {
        result.current.setCurrentStep('guest_details');
      });

      unmount();

      expect(mockTransport).toHaveBeenCalledWith(
        expect.objectContaining({
          event_type: 'booking_abandoned',
          step: 'guest_details',
        })
      );
    });
  });

  describe('Session ID persistence (AC7)', () => {
    it('uses same session ID for all events in a booking flow', () => {
      const { result, unmount } = renderHook(() => useBookingAnalytics(defaultOptions));
      const sessionId = result.current.sessionId;

      act(() => {
        result.current.trackSlotSelected('2025-12-08T19:00:00Z', '2025-12-08', 4);
      });

      act(() => {
        result.current.trackCheckoutStarted('2025-12-08T19:00:00Z', 4);
      });

      // Unmount without completion to trigger abandoned
      unmount();

      // All events should have the same session ID
      mockTransport.mock.calls.forEach((call) => {
        expect(call[0].session_id).toBe(sessionId);
      });
    });
  });
});
