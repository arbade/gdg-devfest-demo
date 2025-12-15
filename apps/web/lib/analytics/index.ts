/**
 * Analytics Module (Story 4.14)
 *
 * Exports booking analytics service and tracking functions.
 *
 * @module lib/analytics
 */

export {
  // Service
  BookingAnalyticsService,
  // Tracking functions
  trackBookingStarted,
  trackSlotSelected,
  trackCheckoutStarted,
  trackBookingCompleted,
  trackBookingAbandoned,
  // Utility functions
  generateSessionId,
  sanitizeForAnalytics,
  // Types
  type BookingEventType,
  type BaseAnalyticsEvent,
  type BookingStartedEvent,
  type SlotSelectedEvent,
  type CheckoutStartedEvent,
  type BookingCompletedEvent,
  type BookingAbandonedEvent,
  type BookingAnalyticsEvent,
  type BookingStep,
  type AbandonmentReason,
  type AnalyticsTransport,
  type BookingStartedInput,
  type SlotSelectedInput,
  type CheckoutStartedInput,
  type BookingCompletedInput,
  type BookingAbandonedInput,
} from './booking-analytics';

// Transports
export {
  consoleTransport,
  silentTransport,
  getDefaultTransport,
} from './transports';
