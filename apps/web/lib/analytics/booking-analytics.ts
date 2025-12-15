/**
 * Booking Analytics Service (Story 4.14)
 *
 * Provides typed analytics tracking for booking funnel events.
 * Supports multiple transports (console, PostHog, etc.) and ensures
 * no PII is ever included in analytics data.
 *
 * @module lib/analytics/booking-analytics
 */

// ============================================================================
// Type Definitions
// ============================================================================

/**
 * All booking funnel event types
 */
export type BookingEventType =
  | 'booking_started'
  | 'slot_selected'
  | 'checkout_started'
  | 'booking_completed'
  | 'booking_abandoned';

/**
 * Base analytics event with common fields
 */
export interface BaseAnalyticsEvent {
  /** Event type identifier */
  event_type: BookingEventType;
  /** ISO 8601 timestamp when event occurred */
  timestamp: string;
  /** Unique session identifier for funnel analysis */
  session_id: string;
}

/**
 * Tracked when user opens booking modal (AC1)
 */
export interface BookingStartedEvent extends BaseAnalyticsEvent {
  event_type: 'booking_started';
  /** Restaurant UUID */
  restaurant_id: string;
  /** Restaurant display name */
  restaurant_name: string;
  /** Initial party size (default: 2) */
  party_size: number;
}

/**
 * Tracked when user selects a time slot (AC2)
 */
export interface SlotSelectedEvent extends BaseAnalyticsEvent {
  event_type: 'slot_selected';
  /** Restaurant UUID */
  restaurant_id: string;
  /** ISO 8601 timestamp of selected slot */
  slot_time: string;
  /** Current party size */
  party_size: number;
  /** Date being booked (YYYY-MM-DD) */
  date_selected: string;
}

/**
 * Tracked when user proceeds to guest details (AC3)
 */
export interface CheckoutStartedEvent extends BaseAnalyticsEvent {
  event_type: 'checkout_started';
  /** Restaurant UUID */
  restaurant_id: string;
  /** Selected slot time */
  slot_time: string;
  /** Party size */
  party_size: number;
  /** Slot hold identifier (if applicable) */
  hold_id?: string;
}

/**
 * Tracked when booking is successfully completed (AC4)
 */
export interface BookingCompletedEvent extends BaseAnalyticsEvent {
  event_type: 'booking_completed';
  /** Restaurant UUID */
  restaurant_id: string;
  /** Created reservation UUID */
  reservation_id: string;
  /** Alphanumeric confirmation code */
  confirmation_code: string;
  /** Final party size */
  party_size: number;
  /** Reserved time */
  slot_time: string;
  /** Time from booking_started to completion in milliseconds */
  booking_duration_ms: number;
}

/**
 * Step in booking flow for abandonment tracking
 */
export type BookingStep = 'slot_selection' | 'guest_details' | 'confirmation';

/**
 * Reason for booking abandonment
 */
export type AbandonmentReason = 'user_closed' | 'slot_conflict' | 'error' | 'timeout' | 'unknown';

/**
 * Tracked when user abandons booking flow (AC5)
 */
export interface BookingAbandonedEvent extends BaseAnalyticsEvent {
  event_type: 'booking_abandoned';
  /** Restaurant UUID */
  restaurant_id: string;
  /** Last step reached in booking flow */
  step: BookingStep;
  /** Reason for abandonment */
  reason: AbandonmentReason;
  /** Time spent in booking flow in milliseconds */
  time_spent_ms: number;
}

/**
 * Union type of all booking analytics events
 */
export type BookingAnalyticsEvent =
  | BookingStartedEvent
  | SlotSelectedEvent
  | CheckoutStartedEvent
  | BookingCompletedEvent
  | BookingAbandonedEvent;

/**
 * Transport function signature for analytics events
 */
export type AnalyticsTransport = (event: BookingAnalyticsEvent) => void;

// ============================================================================
// PII Fields to Strip (AC6)
// ============================================================================

/**
 * Fields that may contain PII and must be stripped from analytics
 * Comprehensive list covering common field naming conventions
 */
const PII_FIELDS = [
  // Name fields
  'name',
  'guestName',
  'guest_name',
  'firstName',
  'first_name',
  'lastName',
  'last_name',
  'fullName',
  'full_name',
  // Email fields
  'email',
  'guestEmail',
  'guest_email',
  'emailAddress',
  'email_address',
  // Phone fields
  'phone',
  'guestPhone',
  'guest_phone',
  'phoneNumber',
  'phone_number',
  'mobile',
  'mobileNumber',
  'mobile_number',
  // Date of birth / Age
  'dateOfBirth',
  'date_of_birth',
  'dob',
  'birthDate',
  'birth_date',
  'age',
  // Financial / Sensitive identifiers
  'ssn',
  'socialSecurity',
  'social_security',
  'creditCard',
  'credit_card',
  'cardNumber',
  'card_number',
  // Other PII
  'specialRequests',
  'special_requests',
  'guestInfo',
  'guest_info',
  'address',
  'streetAddress',
  'street_address',
  'ip',
  'ipAddress',
  'ip_address',
  'userAgent',
  'user_agent',
  'password',
  'token',
  'accessToken',
  'access_token',
];

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Generate a unique session ID for funnel analysis (AC7)
 *
 * Uses crypto.randomUUID() for UUID v4 generation.
 * Falls back to a timestamp-based ID if crypto is unavailable.
 *
 * @returns UUID v4 string
 */
export function generateSessionId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  // Fallback for environments without crypto.randomUUID
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Sanitize data to remove any PII before tracking (AC6)
 *
 * Removes all fields that may contain personally identifiable information.
 * This ensures analytics data is privacy-safe.
 *
 * @param data - Raw data object that may contain PII
 * @returns Sanitized data object with PII fields removed
 */
export function sanitizeForAnalytics<T extends Record<string, unknown>>(data: T): Partial<T> {
  const sanitized: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(data)) {
    // Skip PII fields
    if (PII_FIELDS.includes(key)) {
      continue;
    }
    // Skip ALL nested objects as a safety measure - they might contain PII
    // This is intentionally aggressive to prevent accidental PII leakage.
    // If future analytics need nested data, add specific allowlisted fields.
    if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      continue;
    }
    sanitized[key] = value;
  }

  return sanitized as Partial<T>;
}

/**
 * Get current ISO 8601 timestamp
 */
function getCurrentTimestamp(): string {
  return new Date().toISOString();
}

// ============================================================================
// Analytics Service (Singleton)
// ============================================================================

/**
 * Booking Analytics Service
 *
 * Singleton service for tracking booking funnel events.
 * Supports pluggable transports and ensures PII is never tracked.
 */
export class BookingAnalyticsService {
  private static instance: BookingAnalyticsService | null = null;
  private transport: AnalyticsTransport;

  private constructor() {
    // Default to console transport in development
    this.transport = this.defaultConsoleTransport;
  }

  /**
   * Get singleton instance
   */
  static getInstance(): BookingAnalyticsService {
    if (!BookingAnalyticsService.instance) {
      BookingAnalyticsService.instance = new BookingAnalyticsService();
    }
    return BookingAnalyticsService.instance;
  }

  /**
   * Reset singleton instance (for testing)
   */
  static resetInstance(): void {
    BookingAnalyticsService.instance = null;
  }

  /**
   * Set custom transport for analytics events
   */
  setTransport(transport: AnalyticsTransport): void {
    this.transport = transport;
  }

  /**
   * Track an analytics event
   *
   * Sanitizes data before sending to transport.
   */
  track(event: BookingAnalyticsEvent): void {
    const sanitizedEvent = sanitizeForAnalytics(event) as BookingAnalyticsEvent;
    this.transport(sanitizedEvent);
  }

  /**
   * Default console transport for development
   */
  private defaultConsoleTransport: AnalyticsTransport = (event) => {
    if (process.env.NODE_ENV === 'development') {
      console.log('[ANALYTICS]', event.event_type, event);
    }
  };
}

// ============================================================================
// Tracking Functions
// ============================================================================

/**
 * Input data for trackBookingStarted (without auto-generated fields)
 */
export interface BookingStartedInput {
  restaurant_id: string;
  restaurant_name: string;
  party_size: number;
  session_id: string;
}

/**
 * Track booking_started event (AC1)
 *
 * Call when user opens the booking modal.
 *
 * @param data - Event data (restaurant_id, restaurant_name, party_size, session_id)
 */
export function trackBookingStarted(data: BookingStartedInput): void {
  const event: BookingStartedEvent = {
    event_type: 'booking_started',
    timestamp: getCurrentTimestamp(),
    ...data,
  };
  BookingAnalyticsService.getInstance().track(event);
}

/**
 * Input data for trackSlotSelected
 */
export interface SlotSelectedInput {
  restaurant_id: string;
  slot_time: string;
  party_size: number;
  session_id: string;
  date_selected: string;
}

/**
 * Track slot_selected event (AC2)
 *
 * Call when user taps on an available time slot.
 *
 * @param data - Event data
 */
export function trackSlotSelected(data: SlotSelectedInput): void {
  const event: SlotSelectedEvent = {
    event_type: 'slot_selected',
    timestamp: getCurrentTimestamp(),
    ...data,
  };
  BookingAnalyticsService.getInstance().track(event);
}

/**
 * Input data for trackCheckoutStarted
 */
export interface CheckoutStartedInput {
  restaurant_id: string;
  slot_time: string;
  party_size: number;
  session_id: string;
  hold_id?: string;
}

/**
 * Track checkout_started event (AC3)
 *
 * Call when user clicks "Continue" to proceed to guest details.
 *
 * @param data - Event data
 */
export function trackCheckoutStarted(data: CheckoutStartedInput): void {
  const event: CheckoutStartedEvent = {
    event_type: 'checkout_started',
    timestamp: getCurrentTimestamp(),
    ...data,
  };
  BookingAnalyticsService.getInstance().track(event);
}

/**
 * Input data for trackBookingCompleted
 */
export interface BookingCompletedInput {
  restaurant_id: string;
  reservation_id: string;
  confirmation_code: string;
  party_size: number;
  slot_time: string;
  session_id: string;
  booking_duration_ms: number;
}

/**
 * Track booking_completed event (AC4)
 *
 * Call when booking is successfully completed and confirmation is shown.
 *
 * @param data - Event data
 */
export function trackBookingCompleted(data: BookingCompletedInput): void {
  const event: BookingCompletedEvent = {
    event_type: 'booking_completed',
    timestamp: getCurrentTimestamp(),
    ...data,
  };
  BookingAnalyticsService.getInstance().track(event);
}

/**
 * Input data for trackBookingAbandoned
 */
export interface BookingAbandonedInput {
  restaurant_id: string;
  step: BookingStep;
  reason: AbandonmentReason;
  session_id: string;
  time_spent_ms: number;
}

/**
 * Track booking_abandoned event (AC5)
 *
 * Call when user leaves the booking flow without completing.
 *
 * @param data - Event data
 */
export function trackBookingAbandoned(data: BookingAbandonedInput): void {
  const event: BookingAbandonedEvent = {
    event_type: 'booking_abandoned',
    timestamp: getCurrentTimestamp(),
    ...data,
  };
  BookingAnalyticsService.getInstance().track(event);
}
