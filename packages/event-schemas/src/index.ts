/**
 * Kafka event schema definitions for the restaurant reservation platform
 * @module @repo/event-schemas
 *
 * Topic naming convention: {domain}.{entity}.{action}
 * Examples:
 * - reservations.reservation.created
 * - restaurants.table.status-changed
 * - notifications.email.requested
 */

// Base event interface
export interface BaseEvent<T = unknown> {
  id: string;
  timestamp: string;
  version: string;
  source: string;
  type: string;
  payload: T;
  metadata?: Record<string, unknown>;
}

// Event categories (from architecture)
export enum EventCategory {
  DOMAIN = 'domain',
  INTEGRATION = 'integration',
  AUDIT = 'audit',
}

// Placeholder event types - to be expanded as services are developed
export * from './placeholder-events';
