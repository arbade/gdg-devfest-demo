import {
  NotificationType,
  NotificationChannel,
  NotificationStatus,
} from '@repo/shared-types';

/**
 * Payload for notification status changed event
 */
export interface NotificationStatusChangedPayload {
  notificationId: string;
  reservationId: string;
  type: NotificationType;
  channel: NotificationChannel;
  previousStatus: NotificationStatus;
  newStatus: NotificationStatus;
  errorMessage?: string;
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
 * Notification status changed event
 */
export interface NotificationStatusChangedEvent {
  type: 'NotificationStatusChanged';
  timestamp: string;
  payload: NotificationStatusChangedPayload;
  metadata?: EventMetadata;
}

/**
 * Create a NotificationStatusChanged event
 */
export function createNotificationStatusChangedEvent(
  payload: NotificationStatusChangedPayload,
): NotificationStatusChangedEvent {
  return {
    type: 'NotificationStatusChanged',
    timestamp: new Date().toISOString(),
    payload,
  };
}
