import { EventMetadata } from './reservation-created.event';

/**
 * Event payload for reservation updated
 * Story 6.1: Added guestInfo and restaurantName for modification notifications
 */
export interface ReservationUpdatedPayload {
  reservationId: string;
  restaurantId: string;
  restaurantName?: string;
  userId?: string;
  confirmationCode: string;
  guestInfo: {
    name: string;
    email: string;
    phone?: string;
  };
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
 * Reservation updated event
 */
export interface ReservationUpdatedEvent {
  type: 'ReservationUpdated';
  timestamp: string;
  payload: ReservationUpdatedPayload;
  metadata?: EventMetadata;
}

/**
 * Create a ReservationUpdated event
 */
export function createReservationUpdatedEvent(
  payload: ReservationUpdatedPayload,
): ReservationUpdatedEvent {
  return {
    type: 'ReservationUpdated',
    timestamp: new Date().toISOString(),
    payload,
  };
}
