/**
 * Tests for Booking Analytics Service (Story 4.14)
 *
 * Tests cover:
 * - Event type definitions and validation
 * - Session ID generation (UUID v4)
 * - PII sanitization
 * - Transport layer
 * - All 5 event tracking functions
 */

import {
  BookingAnalyticsService,
  trackBookingStarted,
  trackSlotSelected,
  trackCheckoutStarted,
  trackBookingCompleted,
  trackBookingAbandoned,
  generateSessionId,
  sanitizeForAnalytics,
  type BookingStartedEvent,
  type SlotSelectedEvent,
  type CheckoutStartedEvent,
  type BookingCompletedEvent,
  type BookingAbandonedEvent,
} from '@/lib/analytics/booking-analytics';

// UUID v4 regex pattern
const UUID_V4_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe('booking-analytics', () => {
  let consoleSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    // Spy on console.log for transport testing
    consoleSpy = jest.spyOn(console, 'log').mockImplementation();
    // Reset singleton for clean tests
    BookingAnalyticsService.resetInstance();
  });

  afterEach(() => {
    consoleSpy.mockRestore();
  });

  describe('generateSessionId (AC7)', () => {
    it('generates a valid UUID v4', () => {
      const sessionId = generateSessionId();
      expect(sessionId).toMatch(UUID_V4_REGEX);
    });

    it('generates unique IDs on each call', () => {
      const id1 = generateSessionId();
      const id2 = generateSessionId();
      const id3 = generateSessionId();

      expect(id1).not.toBe(id2);
      expect(id2).not.toBe(id3);
      expect(id1).not.toBe(id3);
    });

    it('generates IDs in correct format (8-4-4-4-12)', () => {
      const sessionId = generateSessionId();
      const parts = sessionId.split('-');

      expect(parts).toHaveLength(5);
      expect(parts[0]).toHaveLength(8);
      expect(parts[1]).toHaveLength(4);
      expect(parts[2]).toHaveLength(4);
      expect(parts[3]).toHaveLength(4);
      expect(parts[4]).toHaveLength(12);
    });
  });

  describe('sanitizeForAnalytics (AC6)', () => {
    it('removes guest name from data', () => {
      const data = {
        restaurant_id: 'rest_123',
        guestName: 'John Doe',
        guest_name: 'John Doe',
        name: 'John Doe',
      };

      const sanitized = sanitizeForAnalytics(data);

      expect(sanitized).not.toHaveProperty('guestName');
      expect(sanitized).not.toHaveProperty('guest_name');
      expect(sanitized).not.toHaveProperty('name');
      expect(sanitized.restaurant_id).toBe('rest_123');
    });

    it('removes email addresses from data', () => {
      const data = {
        restaurant_id: 'rest_123',
        email: 'john@example.com',
        guestEmail: 'john@example.com',
        guest_email: 'john@example.com',
      };

      const sanitized = sanitizeForAnalytics(data);

      expect(sanitized).not.toHaveProperty('email');
      expect(sanitized).not.toHaveProperty('guestEmail');
      expect(sanitized).not.toHaveProperty('guest_email');
    });

    it('removes phone numbers from data', () => {
      const data = {
        restaurant_id: 'rest_123',
        phone: '+1234567890',
        guestPhone: '+1234567890',
        guest_phone: '+1234567890',
        phoneNumber: '+1234567890',
      };

      const sanitized = sanitizeForAnalytics(data);

      expect(sanitized).not.toHaveProperty('phone');
      expect(sanitized).not.toHaveProperty('guestPhone');
      expect(sanitized).not.toHaveProperty('guest_phone');
      expect(sanitized).not.toHaveProperty('phoneNumber');
    });

    it('removes special requests (may contain PII)', () => {
      const data = {
        restaurant_id: 'rest_123',
        specialRequests: 'Please call John at 555-1234',
        special_requests: 'Birthday for Sarah',
      };

      const sanitized = sanitizeForAnalytics(data);

      expect(sanitized).not.toHaveProperty('specialRequests');
      expect(sanitized).not.toHaveProperty('special_requests');
    });

    it('preserves safe analytics data', () => {
      const data = {
        restaurant_id: 'rest_123',
        restaurant_name: 'The Olive Terrace',
        party_size: 4,
        slot_time: '2025-12-08T19:00:00Z',
        session_id: 'session-123',
        confirmation_code: 'ABC123',
        reservation_id: 'res_456',
      };

      const sanitized = sanitizeForAnalytics(data);

      expect(sanitized.restaurant_id).toBe('rest_123');
      expect(sanitized.restaurant_name).toBe('The Olive Terrace');
      expect(sanitized.party_size).toBe(4);
      expect(sanitized.slot_time).toBe('2025-12-08T19:00:00Z');
      expect(sanitized.session_id).toBe('session-123');
      expect(sanitized.confirmation_code).toBe('ABC123');
      expect(sanitized.reservation_id).toBe('res_456');
    });

    it('handles nested objects by removing PII fields', () => {
      const data = {
        restaurant_id: 'rest_123',
        guestInfo: {
          name: 'John Doe',
          email: 'john@example.com',
        },
      };

      const sanitized = sanitizeForAnalytics(data);

      expect(sanitized).not.toHaveProperty('guestInfo');
    });
  });

  describe('BookingAnalyticsService', () => {
    it('is a singleton', () => {
      const instance1 = BookingAnalyticsService.getInstance();
      const instance2 = BookingAnalyticsService.getInstance();

      expect(instance1).toBe(instance2);
    });

    it('tracks events via transport', () => {
      const service = BookingAnalyticsService.getInstance();
      const mockTransport = jest.fn();
      service.setTransport(mockTransport);

      service.track({
        event_type: 'booking_started',
        timestamp: new Date().toISOString(),
        session_id: 'test-session',
        restaurant_id: 'rest_123',
        restaurant_name: 'Test Restaurant',
        party_size: 2,
      });

      expect(mockTransport).toHaveBeenCalledTimes(1);
      expect(mockTransport).toHaveBeenCalledWith(
        expect.objectContaining({
          event_type: 'booking_started',
          restaurant_id: 'rest_123',
        })
      );
    });

    it('sanitizes data before tracking', () => {
      const service = BookingAnalyticsService.getInstance();
      const mockTransport = jest.fn();
      service.setTransport(mockTransport);

      service.track({
        event_type: 'booking_started',
        timestamp: new Date().toISOString(),
        session_id: 'test-session',
        restaurant_id: 'rest_123',
        restaurant_name: 'Test Restaurant',
        party_size: 2,
        // @ts-expect-error - Testing PII removal
        email: 'test@example.com',
      });

      const trackedEvent = mockTransport.mock.calls[0][0];
      expect(trackedEvent).not.toHaveProperty('email');
    });
  });

  describe('trackBookingStarted (AC1)', () => {
    it('tracks booking_started event with required fields', () => {
      const service = BookingAnalyticsService.getInstance();
      const mockTransport = jest.fn();
      service.setTransport(mockTransport);

      trackBookingStarted({
        restaurant_id: 'rest_123',
        restaurant_name: 'The Olive Terrace',
        party_size: 2,
        session_id: 'session-abc',
      });

      expect(mockTransport).toHaveBeenCalledWith(
        expect.objectContaining({
          event_type: 'booking_started',
          restaurant_id: 'rest_123',
          restaurant_name: 'The Olive Terrace',
          party_size: 2,
          session_id: 'session-abc',
        })
      );
    });

    it('includes timestamp in ISO 8601 format', () => {
      const service = BookingAnalyticsService.getInstance();
      const mockTransport = jest.fn();
      service.setTransport(mockTransport);

      const beforeTime = new Date().toISOString();
      trackBookingStarted({
        restaurant_id: 'rest_123',
        restaurant_name: 'Test',
        party_size: 2,
        session_id: 'session-123',
      });
      const afterTime = new Date().toISOString();

      const event = mockTransport.mock.calls[0][0] as BookingStartedEvent;
      expect(event.timestamp).toBeDefined();
      expect(new Date(event.timestamp).toISOString()).toBe(event.timestamp);
      expect(event.timestamp >= beforeTime).toBe(true);
      expect(event.timestamp <= afterTime).toBe(true);
    });
  });

  describe('trackSlotSelected (AC2)', () => {
    it('tracks slot_selected event with required fields', () => {
      const service = BookingAnalyticsService.getInstance();
      const mockTransport = jest.fn();
      service.setTransport(mockTransport);

      trackSlotSelected({
        restaurant_id: 'rest_123',
        slot_time: '2025-12-08T19:00:00Z',
        party_size: 4,
        session_id: 'session-abc',
        date_selected: '2025-12-08',
      });

      expect(mockTransport).toHaveBeenCalledWith(
        expect.objectContaining({
          event_type: 'slot_selected',
          restaurant_id: 'rest_123',
          slot_time: '2025-12-08T19:00:00Z',
          party_size: 4,
          session_id: 'session-abc',
          date_selected: '2025-12-08',
        })
      );
    });
  });

  describe('trackCheckoutStarted (AC3)', () => {
    it('tracks checkout_started event with required fields', () => {
      const service = BookingAnalyticsService.getInstance();
      const mockTransport = jest.fn();
      service.setTransport(mockTransport);

      trackCheckoutStarted({
        restaurant_id: 'rest_123',
        slot_time: '2025-12-08T19:00:00Z',
        party_size: 4,
        session_id: 'session-abc',
      });

      expect(mockTransport).toHaveBeenCalledWith(
        expect.objectContaining({
          event_type: 'checkout_started',
          restaurant_id: 'rest_123',
          slot_time: '2025-12-08T19:00:00Z',
          party_size: 4,
          session_id: 'session-abc',
        })
      );
    });

    it('includes optional hold_id when provided', () => {
      const service = BookingAnalyticsService.getInstance();
      const mockTransport = jest.fn();
      service.setTransport(mockTransport);

      trackCheckoutStarted({
        restaurant_id: 'rest_123',
        slot_time: '2025-12-08T19:00:00Z',
        party_size: 4,
        session_id: 'session-abc',
        hold_id: 'hold_xyz',
      });

      expect(mockTransport).toHaveBeenCalledWith(
        expect.objectContaining({
          hold_id: 'hold_xyz',
        })
      );
    });
  });

  describe('trackBookingCompleted (AC4)', () => {
    it('tracks booking_completed event with required fields', () => {
      const service = BookingAnalyticsService.getInstance();
      const mockTransport = jest.fn();
      service.setTransport(mockTransport);

      trackBookingCompleted({
        restaurant_id: 'rest_123',
        reservation_id: 'res_456',
        confirmation_code: 'ABC789',
        party_size: 4,
        slot_time: '2025-12-08T19:00:00Z',
        session_id: 'session-abc',
        booking_duration_ms: 120000,
      });

      expect(mockTransport).toHaveBeenCalledWith(
        expect.objectContaining({
          event_type: 'booking_completed',
          restaurant_id: 'rest_123',
          reservation_id: 'res_456',
          confirmation_code: 'ABC789',
          party_size: 4,
          slot_time: '2025-12-08T19:00:00Z',
          session_id: 'session-abc',
          booking_duration_ms: 120000,
        })
      );
    });
  });

  describe('trackBookingAbandoned (AC5)', () => {
    it('tracks booking_abandoned event with required fields', () => {
      const service = BookingAnalyticsService.getInstance();
      const mockTransport = jest.fn();
      service.setTransport(mockTransport);

      trackBookingAbandoned({
        restaurant_id: 'rest_123',
        step: 'guest_details',
        reason: 'user_closed',
        session_id: 'session-abc',
        time_spent_ms: 60000,
      });

      expect(mockTransport).toHaveBeenCalledWith(
        expect.objectContaining({
          event_type: 'booking_abandoned',
          restaurant_id: 'rest_123',
          step: 'guest_details',
          reason: 'user_closed',
          session_id: 'session-abc',
          time_spent_ms: 60000,
        })
      );
    });

    it('accepts all valid step values', () => {
      const service = BookingAnalyticsService.getInstance();
      const mockTransport = jest.fn();
      service.setTransport(mockTransport);

      const steps: Array<'slot_selection' | 'guest_details' | 'confirmation'> = [
        'slot_selection',
        'guest_details',
        'confirmation',
      ];

      steps.forEach((step) => {
        trackBookingAbandoned({
          restaurant_id: 'rest_123',
          step,
          reason: 'user_closed',
          session_id: 'session-abc',
          time_spent_ms: 60000,
        });
      });

      expect(mockTransport).toHaveBeenCalledTimes(3);
    });

    it('accepts all valid reason values', () => {
      const service = BookingAnalyticsService.getInstance();
      const mockTransport = jest.fn();
      service.setTransport(mockTransport);

      const reasons: Array<'user_closed' | 'slot_conflict' | 'error' | 'timeout' | 'unknown'> = [
        'user_closed',
        'slot_conflict',
        'error',
        'timeout',
        'unknown',
      ];

      reasons.forEach((reason) => {
        trackBookingAbandoned({
          restaurant_id: 'rest_123',
          step: 'slot_selection',
          reason,
          session_id: 'session-abc',
          time_spent_ms: 60000,
        });
      });

      expect(mockTransport).toHaveBeenCalledTimes(5);
    });
  });

  describe('Event timestamp format', () => {
    it('all events include ISO 8601 timestamp', () => {
      const service = BookingAnalyticsService.getInstance();
      const mockTransport = jest.fn();
      service.setTransport(mockTransport);

      // Track all event types
      trackBookingStarted({
        restaurant_id: 'rest_123',
        restaurant_name: 'Test',
        party_size: 2,
        session_id: 'session-1',
      });

      trackSlotSelected({
        restaurant_id: 'rest_123',
        slot_time: '2025-12-08T19:00:00Z',
        party_size: 2,
        session_id: 'session-1',
        date_selected: '2025-12-08',
      });

      trackCheckoutStarted({
        restaurant_id: 'rest_123',
        slot_time: '2025-12-08T19:00:00Z',
        party_size: 2,
        session_id: 'session-1',
      });

      trackBookingCompleted({
        restaurant_id: 'rest_123',
        reservation_id: 'res_456',
        confirmation_code: 'ABC',
        party_size: 2,
        slot_time: '2025-12-08T19:00:00Z',
        session_id: 'session-1',
        booking_duration_ms: 1000,
      });

      trackBookingAbandoned({
        restaurant_id: 'rest_123',
        step: 'slot_selection',
        reason: 'user_closed',
        session_id: 'session-1',
        time_spent_ms: 1000,
      });

      // All 5 events should have valid ISO timestamps
      expect(mockTransport).toHaveBeenCalledTimes(5);
      mockTransport.mock.calls.forEach((call) => {
        const event = call[0];
        expect(event.timestamp).toBeDefined();
        // Validate ISO 8601 format
        expect(() => new Date(event.timestamp)).not.toThrow();
        expect(new Date(event.timestamp).toISOString()).toBe(event.timestamp);
      });
    });
  });
});
