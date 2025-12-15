/**
 * Placeholder event schemas - to be replaced with actual domain events
 */

import type { BaseEvent } from './index';

// Reservation events (to be implemented)
export interface ReservationCreatedPayload {
  reservationId: string;
  restaurantId: string;
  userId?: string;
  partySize: number;
  slotStart: string;
  slotEnd: string;
}

export type ReservationCreatedEvent = BaseEvent<ReservationCreatedPayload>;

// Auth events (to be implemented)
export interface UserRegisteredPayload {
  userId: string;
  email: string;
  name: string;
}

export type UserRegisteredEvent = BaseEvent<UserRegisteredPayload>;
