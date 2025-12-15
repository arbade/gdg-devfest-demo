/**
 * Types for reservation events consumed by notification service
 * These match the events published by the reservation service
 */

/**
 * Guest information included in reservation events
 */
export interface GuestInfo {
  name: string;
  email: string;
  phone: string;
}

/**
 * Event metadata for reservation events
 * Note: This is the same as EventMetadata in notification-status-changed.event.ts
 * but defined separately to avoid circular imports
 */
export interface ReservationEventMetadata {
  correlationId: string;
  source: string;
  publishedAt?: string;
}

/**
 * Payload for reservation created event
 */
export interface ReservationCreatedPayload {
  reservationId: string;
  restaurantId: string;
  restaurantName?: string; // Optional - if not provided, falls back to restaurantId
  restaurantAddress?: string; // Optional - AC2: Restaurant address for email template
  restaurantPhone?: string; // Optional - AC2: Restaurant contact for email template
  userId?: string;
  confirmationCode: string;
  guestInfo: GuestInfo;
  slotStart: string;
  slotEnd: string;
  partySize: number;
  status: string;
  specialRequests?: string;
  source: string;
}

/**
 * Reservation created event (consumed from reservation service)
 */
export interface ReservationCreatedEvent {
  type: 'ReservationCreated';
  timestamp: string;
  payload: ReservationCreatedPayload;
  metadata?: ReservationEventMetadata;
}

/**
 * Payload for reservation cancelled event
 */
export interface ReservationCancelledPayload {
  reservationId: string;
  restaurantId: string;
  restaurantName?: string; // Optional - if not provided, falls back to restaurantId
  userId?: string;
  confirmationCode: string;
  guestInfo: GuestInfo;
  slotStart: string;
  slotEnd: string;
  partySize: number;
  cancelledAt: string;
  cancelReason?: string;
  cancelledBy: 'guest' | 'staff';
}

/**
 * Reservation cancelled event (consumed from reservation service)
 */
export interface ReservationCancelledEvent {
  type: 'ReservationCancelled';
  timestamp: string;
  payload: ReservationCancelledPayload;
  metadata?: ReservationEventMetadata;
}

/**
 * Type guard for ReservationCreatedEvent
 */
export function isReservationCreatedEvent(
  event: unknown,
): event is ReservationCreatedEvent {
  return (
    event !== null &&
    typeof event === 'object' &&
    'type' in event &&
    event.type === 'ReservationCreated' &&
    'payload' in event &&
    event.payload !== null &&
    typeof event.payload === 'object'
  );
}

/**
 * Type guard for ReservationCancelledEvent
 */
export function isReservationCancelledEvent(
  event: unknown,
): event is ReservationCancelledEvent {
  return (
    event !== null &&
    typeof event === 'object' &&
    'type' in event &&
    event.type === 'ReservationCancelled' &&
    'payload' in event &&
    event.payload !== null &&
    typeof event.payload === 'object'
  );
}

/**
 * Story 6.1 AC3: Payload for reservation updated event
 */
export interface ReservationUpdatedPayload {
  reservationId: string;
  restaurantId: string;
  restaurantName?: string;
  userId?: string;
  confirmationCode: string;
  guestInfo: GuestInfo;
  changes: {
    field: string;
    oldValue: unknown;
    newValue: unknown;
  }[];
  slotStart: string;
  slotEnd: string;
  partySize: number;
  status: string;
  specialRequests?: string;
}

/**
 * Story 6.1 AC3: Reservation updated event (consumed from reservation service)
 */
export interface ReservationUpdatedEvent {
  type: 'ReservationUpdated';
  timestamp: string;
  payload: ReservationUpdatedPayload;
  metadata?: ReservationEventMetadata;
}

/**
 * Story 6.1: Type guard for ReservationUpdatedEvent
 */
export function isReservationUpdatedEvent(
  event: unknown,
): event is ReservationUpdatedEvent {
  return (
    event !== null &&
    typeof event === 'object' &&
    'type' in event &&
    event.type === 'ReservationUpdated' &&
    'payload' in event &&
    event.payload !== null &&
    typeof event.payload === 'object'
  );
}
