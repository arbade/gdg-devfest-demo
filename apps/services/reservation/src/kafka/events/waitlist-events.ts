/**
 * Event payload for waitlist entry added
 */
export interface WaitlistEntryAddedPayload {
  entryId: string;
  restaurantId: string;
  guestName: string;
  partySize: number;
  position: number;
  estimatedWaitMinutes: number;
}

/**
 * Waitlist entry added event
 */
export interface WaitlistEntryAddedEvent {
  type: 'WaitlistEntryAdded';
  timestamp: string;
  payload: WaitlistEntryAddedPayload;
}

/**
 * Event payload for waitlist entry updated
 */
export interface WaitlistEntryUpdatedPayload {
  entryId: string;
  restaurantId: string;
  oldStatus: string;
  newStatus: string;
  position: number;
}

/**
 * Waitlist entry updated event
 */
export interface WaitlistEntryUpdatedEvent {
  type: 'WaitlistEntryUpdated';
  timestamp: string;
  payload: WaitlistEntryUpdatedPayload;
}

/**
 * Event payload for waitlist entry removed
 */
export interface WaitlistEntryRemovedPayload {
  entryId: string;
  restaurantId: string;
}

/**
 * Waitlist entry removed event
 */
export interface WaitlistEntryRemovedEvent {
  type: 'WaitlistEntryRemoved';
  timestamp: string;
  payload: WaitlistEntryRemovedPayload;
}

/**
 * Event payload for waitlist entry seated
 */
export interface WaitlistEntrySeatedPayload {
  entryId: string;
  tableId: string;
  restaurantId: string;
  guestName: string;
  partySize: number;
  staffId: string;
}

/**
 * Waitlist entry seated event
 */
export interface WaitlistEntrySeatedEvent {
  type: 'WaitlistEntrySeated';
  timestamp: string;
  payload: WaitlistEntrySeatedPayload;
}

/**
 * Event payload for waitlist SMS notification
 */
export interface WaitlistSmsNotificationPayload {
  entryId: string;
  phoneNumber: string;
  guestName: string;
  tableName: string;
  message: string;
}

/**
 * Waitlist SMS notification event
 */
export interface WaitlistSmsNotificationEvent {
  type: 'WaitlistSmsNotification';
  timestamp: string;
  payload: WaitlistSmsNotificationPayload;
}

/**
 * Create a WaitlistEntryAdded event
 */
export function createWaitlistEntryAddedEvent(
  payload: WaitlistEntryAddedPayload,
): WaitlistEntryAddedEvent {
  return {
    type: 'WaitlistEntryAdded',
    timestamp: new Date().toISOString(),
    payload,
  };
}

/**
 * Create a WaitlistEntryUpdated event
 */
export function createWaitlistEntryUpdatedEvent(
  payload: WaitlistEntryUpdatedPayload,
): WaitlistEntryUpdatedEvent {
  return {
    type: 'WaitlistEntryUpdated',
    timestamp: new Date().toISOString(),
    payload,
  };
}

/**
 * Create a WaitlistEntryRemoved event
 */
export function createWaitlistEntryRemovedEvent(
  payload: WaitlistEntryRemovedPayload,
): WaitlistEntryRemovedEvent {
  return {
    type: 'WaitlistEntryRemoved',
    timestamp: new Date().toISOString(),
    payload,
  };
}

/**
 * Create a WaitlistEntrySeated event
 */
export function createWaitlistEntrySeatedEvent(
  payload: WaitlistEntrySeatedPayload,
): WaitlistEntrySeatedEvent {
  return {
    type: 'WaitlistEntrySeated',
    timestamp: new Date().toISOString(),
    payload,
  };
}

/**
 * Create a WaitlistSmsNotification event
 */
export function createWaitlistSmsNotificationEvent(
  payload: WaitlistSmsNotificationPayload,
): WaitlistSmsNotificationEvent {
  return {
    type: 'WaitlistSmsNotification',
    timestamp: new Date().toISOString(),
    payload,
  };
}
