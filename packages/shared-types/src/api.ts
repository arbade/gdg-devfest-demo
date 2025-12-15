/**
 * API-related type definitions
 * @module @repo/shared-types/api
 */

import { PaginationMeta } from './common';

/**
 * API error details
 */
export interface ApiErrorDetail {
  /** Field that caused the error */
  field?: string;
  /** Error code */
  code: string;
  /** Error message */
  message: string;
}

/**
 * API error response structure
 */
export interface ApiError {
  /** Error code */
  code: string;
  /** Human-readable error message */
  message: string;
  /** Detailed error information */
  details?: ApiErrorDetail[];
  /** Error timestamp */
  timestamp: string;
  /** Request path */
  path: string;
  /** Request ID for tracing */
  requestId?: string;
}

/**
 * Successful API response
 */
export interface ApiSuccessResponse<T> {
  /** Success indicator */
  success: true;
  /** Response data */
  data: T;
  /** Response metadata */
  meta?: Record<string, unknown>;
}

/**
 * Failed API response
 */
export interface ApiFailureResponse {
  /** Success indicator */
  success: false;
  /** Error information */
  error: ApiError;
}

/**
 * Generic API response type
 */
export type ApiResponse<T> = ApiSuccessResponse<T> | ApiFailureResponse;

/**
 * Paginated API response
 */
export interface PaginatedResponse<T> {
  /** Success indicator */
  success: true;
  /** Response data array */
  data: T[];
  /** Pagination metadata */
  pagination: PaginationMeta;
}

/**
 * Health check response
 */
export interface HealthCheckResponse {
  /** Service status */
  status: 'healthy' | 'degraded' | 'unhealthy';
  /** Service name */
  service: string;
  /** Service version */
  version: string;
  /** Uptime in seconds */
  uptime: number;
  /** Timestamp */
  timestamp: string;
  /** Dependency checks */
  dependencies?: {
    [name: string]: {
      status: 'up' | 'down';
      latency?: number;
      message?: string;
    };
  };
}

/**
 * HTTP methods
 */
export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/**
 * API request options
 */
export interface ApiRequestOptions {
  /** HTTP method */
  method?: HttpMethod;
  /** Request headers */
  headers?: Record<string, string>;
  /** Query parameters */
  params?: Record<string, string | number | boolean | undefined>;
  /** Request body */
  body?: unknown;
  /** Request timeout (ms) */
  timeout?: number;
  /** Include credentials */
  withCredentials?: boolean;
}

/**
 * WebSocket message types
 */
export enum WSMessageType {
  /** New reservation created */
  RESERVATION_CREATED = 'reservation_created',
  /** Reservation updated */
  RESERVATION_UPDATED = 'reservation_updated',
  /** Reservation cancelled */
  RESERVATION_CANCELLED = 'reservation_cancelled',
  /** Table status changed */
  TABLE_UPDATED = 'table_updated',
  /** Waitlist changed */
  WAITLIST_CHANGED = 'waitlist_changed',
  /** Connection established */
  CONNECTED = 'connected',
  /** Heartbeat/ping */
  PING = 'ping',
  /** Heartbeat/pong */
  PONG = 'pong',
  /** Error occurred */
  ERROR = 'error',
}

/**
 * WebSocket message structure
 */
export interface WSMessage<T = unknown> {
  /** Message type */
  type: WSMessageType;
  /** Message payload */
  payload: T;
  /** Message timestamp */
  timestamp: string;
  /** Target restaurant (for filtering) */
  restaurantId?: string;
}

/**
 * WebSocket subscription request
 */
export interface WSSubscribeRequest {
  /** Event types to subscribe to */
  events: WSMessageType[];
  /** Restaurant IDs to filter (empty = all) */
  restaurantIds?: string[];
}

/**
 * Batch operation result
 */
export interface BatchOperationResult<T> {
  /** Successfully processed items */
  succeeded: T[];
  /** Failed items with errors */
  failed: Array<{
    item: T;
    error: ApiErrorDetail;
  }>;
  /** Total items processed */
  total: number;
  /** Success count */
  successCount: number;
  /** Failure count */
  failureCount: number;
}
