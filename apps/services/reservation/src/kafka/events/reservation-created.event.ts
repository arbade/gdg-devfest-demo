/**
 * Event payload for reservation created
 */
export interface ReservationCreatedPayload {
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
  status: string;
  specialRequests?: string;
  source: string;
}

/**
 * Event metadata
 */
export interface EventMetadata {
  correlationId: string;
  source: string;
  publishedAt?: string;
}

/**
 * Reservation created event
 */
export interface ReservationCreatedEvent {
  type: 'ReservationCreated';
  timestamp: string;
  payload: ReservationCreatedPayload;
  metadata?: EventMetadata;
}

/**
 * Create a ReservationCreated event
 */
export function createReservationCreatedEvent(
  payload: ReservationCreatedPayload,
): ReservationCreatedEvent {
  return {
    type: 'ReservationCreated',
    timestamp: new Date().toISOString(),
    payload,
  };
}
