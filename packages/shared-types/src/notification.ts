/**
 * Notification Types for the Restaurant Reservation Platform
 *
 * @module @repo/shared-types/notification
 * @description Type definitions for the notification system
 */

import { UUID, ISODateString } from './common';

// =============================================================================
// Enums
// =============================================================================

/**
 * Types of notifications that can be sent
 */
export enum NotificationType {
  EMAIL_CONFIRMATION = 'EMAIL_CONFIRMATION',
  SMS_CONFIRMATION = 'SMS_CONFIRMATION',
  EMAIL_REMINDER = 'EMAIL_REMINDER',
  SMS_REMINDER = 'SMS_REMINDER',
  CANCELLATION = 'CANCELLATION',
}

/**
 * Delivery channels for notifications
 */
export enum NotificationChannel {
  EMAIL = 'EMAIL',
  SMS = 'SMS',
  PUSH = 'PUSH',
}

/**
 * Status of a notification
 */
export enum NotificationStatus {
  PENDING = 'PENDING',
  SENT = 'SENT',
  DELIVERED = 'DELIVERED',
  FAILED = 'FAILED',
  BOUNCED = 'BOUNCED',
}

// =============================================================================
// Interfaces
// =============================================================================

/**
 * Notification content data stored as JSON
 */
export interface NotificationContent {
  /** Template ID for rendering */
  templateId?: string;
  /** Subject line for email notifications */
  subject?: string;
  /** Template variables */
  variables: Record<string, unknown>;
  /** Rendered content (after template processing) */
  renderedContent?: string;
}

/**
 * Full Notification entity
 */
export interface Notification {
  id: UUID;
  userId?: UUID | null;
  reservationId: UUID;
  type: NotificationType;
  channel: NotificationChannel;
  status: NotificationStatus;
  recipient: string;
  content: NotificationContent;
  sentAt?: ISODateString | null;
  deliveredAt?: ISODateString | null;
  errorMessage?: string | null;
  retryCount: number;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

/**
 * Notification summary for listing
 */
export interface NotificationSummary {
  id: UUID;
  type: NotificationType;
  channel: NotificationChannel;
  status: NotificationStatus;
  recipient: string;
  sentAt?: ISODateString | null;
  createdAt: ISODateString;
}

// =============================================================================
// DTOs
// =============================================================================

/**
 * DTO for creating a notification
 */
export interface CreateNotificationDto {
  userId?: UUID | null;
  reservationId: UUID;
  type: NotificationType;
  channel: NotificationChannel;
  recipient: string;
  content: NotificationContent;
}

/**
 * DTO for updating notification status
 */
export interface UpdateNotificationStatusDto {
  status: NotificationStatus;
  sentAt?: ISODateString;
  deliveredAt?: ISODateString;
  errorMessage?: string;
}

/**
 * Filter options for querying notifications
 */
export interface NotificationFilters {
  userId?: UUID;
  reservationId?: UUID;
  type?: NotificationType;
  channel?: NotificationChannel;
  status?: NotificationStatus;
  fromDate?: ISODateString;
  toDate?: ISODateString;
}

// =============================================================================
// Kafka Events
// =============================================================================

/**
 * Event payload for reservation created events (consumed)
 */
export interface ReservationCreatedEvent {
  id: string;
  restaurantId: string;
  restaurantName: string;
  userId?: string;
  guestInfo: {
    name: string;
    email: string;
    phone: string;
  };
  partySize: number;
  slotStart: string; // ISO 8601
  slotEnd: string;
  confirmationCode: string;
  createdAt: string;
}

/**
 * Event payload for reservation cancelled events (consumed)
 */
export interface ReservationCancelledEvent {
  id: string;
  restaurantId: string;
  restaurantName: string;
  guestInfo: {
    name: string;
    email: string;
    phone: string;
  };
  partySize: number;
  slotStart: string;
  cancelledAt: string;
  cancelReason?: string;
}

/**
 * Event payload for notification status changed (published)
 */
export interface NotificationStatusChangedEvent {
  notificationId: string;
  reservationId: string;
  type: NotificationType;
  channel: NotificationChannel;
  previousStatus: NotificationStatus;
  newStatus: NotificationStatus;
  timestamp: string;
  errorMessage?: string;
}

// =============================================================================
// Constants
// =============================================================================

/**
 * Retry delays for failed notifications (in milliseconds)
 */
export const NOTIFICATION_RETRY_DELAYS = [
  60 * 1000, // 1 minute
  5 * 60 * 1000, // 5 minutes
  30 * 60 * 1000, // 30 minutes
] as const;

/**
 * Maximum number of retry attempts
 */
export const MAX_NOTIFICATION_RETRIES = 3;

/**
 * Kafka topics for notification events
 */
export const NOTIFICATION_KAFKA_TOPICS = {
  RESERVATION_CREATED: 'reservations.reservation.created',
  RESERVATION_CANCELLED: 'reservations.reservation.cancelled',
  STATUS_CHANGED: 'notifications.notification.status-changed',
} as const;
