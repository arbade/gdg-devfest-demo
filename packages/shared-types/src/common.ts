/**
 * Common utility types used across the platform
 * @module @repo/shared-types/common
 */

/**
 * UUID string type for entity identifiers
 */
export type UUID = string;

/**
 * ISO 8601 date string
 */
export type ISODateString = string;

/**
 * Base entity interface with common fields
 */
export interface BaseEntity {
  /** Unique identifier */
  id: UUID;
  /** Creation timestamp */
  createdAt: Date;
  /** Last update timestamp */
  updatedAt: Date;
}

/**
 * Soft-deletable entity interface
 */
export interface SoftDeletable {
  /** Deletion timestamp (null if not deleted) */
  deletedAt: Date | null;
}

/**
 * Price range indicator (1-4 dollar signs)
 */
export type PriceRange = 1 | 2 | 3 | 4;

/**
 * Geographic coordinates
 */
export interface GeoLocation {
  /** Latitude */
  lat: number;
  /** Longitude */
  lng: number;
}

/**
 * Physical address
 */
export interface Address {
  /** Street address */
  street: string;
  /** City */
  city: string;
  /** State or province */
  state: string;
  /** Postal/ZIP code */
  postalCode: string;
  /** Country code (ISO 3166-1 alpha-2) */
  country: string;
}

/**
 * Time range for operating hours
 */
export interface TimeRange {
  /** Opening time (HH:mm format) */
  open: string;
  /** Closing time (HH:mm format) */
  close: string;
}

/**
 * Day of week enum
 */
export enum DayOfWeek {
  SUNDAY = 0,
  MONDAY = 1,
  TUESDAY = 2,
  WEDNESDAY = 3,
  THURSDAY = 4,
  FRIDAY = 5,
  SATURDAY = 6,
}

/**
 * Pagination parameters
 */
export interface PaginationParams {
  /** Page number (1-indexed) */
  page?: number;
  /** Items per page */
  limit?: number;
}

/**
 * Pagination metadata
 */
export interface PaginationMeta {
  /** Current page number */
  page: number;
  /** Items per page */
  limit: number;
  /** Total number of items */
  total: number;
  /** Total number of pages */
  totalPages: number;
  /** Has next page */
  hasNext: boolean;
  /** Has previous page */
  hasPrev: boolean;
}

/**
 * Sort direction
 */
export type SortDirection = 'asc' | 'desc';

/**
 * Sort parameters
 */
export interface SortParams<T extends string = string> {
  /** Field to sort by */
  sortBy?: T;
  /** Sort direction */
  sortDir?: SortDirection;
}
