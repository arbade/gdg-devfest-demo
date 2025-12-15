import { EventMetadata } from './reservation-created.event';

/**
 * Event payload for reservation cancelled
 */
export interface ReservationCancelledPayload {
  reservationId: string;
  restaurantId: string;
  userId?: string;
  confirmationCode: string;
  guestInfo: {
    name: string;
    email: string;
    phone: string;
  };
  slotStart: string;
  slotEnd: string;
  partySize: number;
  cancelledAt: string;
  cancelReason?: string;
  cancelledBy: 'guest' | 'staff' | 'system';
}

/**
 * Reservation cancelled event
 */
export interface ReservationCancelledEvent {
  type: 'ReservationCancelled';
  timestamp: string;
  payload: ReservationCancelledPayload;
  metadata?: EventMetadata;
}

/**
 * Create a ReservationCancelled event
 */
export function createReservationCancelledEvent(
  payload: ReservationCancelledPayload,
): ReservationCancelledEvent {
  return {
    type: 'ReservationCancelled',
    timestamp: new Date().toISOString(),
    payload,
  };
}
