/**
 * Restaurant-related type definitions
 * @module @repo/shared-types/restaurant
 */

import {
  Address,
  BaseEntity,
  DayOfWeek,
  GeoLocation,
  PriceRange,
  SoftDeletable,
  TimeRange,
  UUID,
} from './common';

/**
 * Restaurant status
 */
export enum RestaurantStatus {
  /** Pending approval */
  PENDING = 'pending',
  /** Active and accepting reservations */
  ACTIVE = 'active',
  /** Temporarily paused */
  PAUSED = 'paused',
  /** Closed permanently */
  CLOSED = 'closed',
}

/**
 * Operating hours for a specific day
 */
export interface DayOperatingHours {
  /** Day of week */
  day: DayOfWeek;
  /** Whether the restaurant is open */
  isOpen: boolean;
  /** Time ranges (supports split shifts) */
  hours: TimeRange[];
}

/**
 * Weekly operating hours (array of daily schedules)
 */
export type OperatingHours = DayOperatingHours[];

/**
 * Restaurant settings
 */
export interface RestaurantSettings {
  /** Minimum party size */
  minPartySize: number;
  /** Maximum party size */
  maxPartySize: number;
  /** Default reservation duration (minutes) */
  defaultDuration: number;
  /** Time slot interval (minutes) */
  slotInterval: number;
  /** Advance booking limit (days) */
  advanceBookingDays: number;
  /** Cancellation deadline (hours before reservation) */
  cancellationDeadlineHours: number;
  /** Auto-confirm reservations */
  autoConfirm: boolean;
  /** Require credit card to hold */
  requireCreditCard: boolean;
}

/**
 * Default restaurant settings
 */
export const DEFAULT_RESTAURANT_SETTINGS: RestaurantSettings = {
  minPartySize: 1,
  maxPartySize: 10,
  defaultDuration: 90,
  slotInterval: 15,
  advanceBookingDays: 30,
  cancellationDeadlineHours: 24,
  autoConfirm: true,
  requireCreditCard: false,
};

/**
 * Restaurant entity
 */
export interface Restaurant extends BaseEntity, SoftDeletable {
  /** Restaurant name */
  name: string;
  /** URL-friendly slug */
  slug: string;
  /** Description */
  description: string;
  /** Cuisine types */
  cuisine: string[];
  /** Price range (1-4) */
  priceRange: PriceRange;
  /** Physical address */
  address: Address;
  /** Geographic location */
  location: GeoLocation;
  /** IANA timezone */
  timezone: string;
  /** Average rating (0-5) */
  rating: number;
  /** Number of reviews */
  reviewCount: number;
  /** Photo URLs */
  photos: string[];
  /** Restaurant settings */
  settings: RestaurantSettings;
  /** Operating hours */
  operatingHours: DayOperatingHours[];
  /** Restaurant status */
  status: RestaurantStatus;
}

/**
 * Restaurant summary (for list views)
 */
export interface RestaurantSummary {
  id: UUID;
  name: string;
  slug: string;
  cuisine: string[];
  priceRange: PriceRange;
  address: Address;
  location: GeoLocation;
  rating: number;
  reviewCount: number;
  /** Primary photo URL */
  photoUrl: string | null;
}

/**
 * Table location within restaurant
 */
export interface TableLocation {
  /** X coordinate on floor map */
  x: number;
  /** Y coordinate on floor map */
  y: number;
  /** Floor number */
  floor: number;
}

/**
 * Table status
 */
export enum TableStatus {
  /** Available for seating */
  AVAILABLE = 'available',
  /** Currently occupied */
  OCCUPIED = 'occupied',
  /** Reserved for upcoming party */
  RESERVED = 'reserved',
  /** Temporarily unavailable */
  UNAVAILABLE = 'unavailable',
}

/**
 * Table entity
 */
export interface Table extends BaseEntity {
  /** Restaurant ID */
  restaurantId: UUID;
  /** Table name/number */
  name: string;
  /** Maximum capacity */
  capacity: number;
  /** Minimum party size */
  minPartySize: number;
  /** Maximum party size */
  maxPartySize: number;
  /** Location on floor map */
  location: TableLocation;
  /** Is outdoor seating */
  isOutdoor: boolean;
  /** Is table active */
  isActive: boolean;
  /** Current status */
  status: TableStatus;
}

/**
 * Create restaurant request
 */
export interface CreateRestaurantDto {
  name: string;
  description: string;
  cuisine: string[];
  priceRange: PriceRange;
  address: Address;
  location: GeoLocation;
  timezone: string;
  settings?: Partial<RestaurantSettings>;
  operatingHours?: DayOperatingHours[];
}

/**
 * Update restaurant request
 */
export interface UpdateRestaurantDto {
  name?: string;
  description?: string;
  cuisine?: string[];
  priceRange?: PriceRange;
  address?: Address;
  location?: GeoLocation;
  timezone?: string;
  settings?: Partial<RestaurantSettings>;
  operatingHours?: DayOperatingHours[];
  status?: RestaurantStatus;
}

/**
 * Create table request
 */
export interface CreateTableDto {
  name: string;
  capacity: number;
  minPartySize?: number;
  maxPartySize?: number;
  location?: TableLocation;
  isOutdoor?: boolean;
}

/**
 * Update table request
 */
export interface UpdateTableDto {
  name?: string;
  capacity?: number;
  minPartySize?: number;
  maxPartySize?: number;
  location?: TableLocation;
  isOutdoor?: boolean;
  isActive?: boolean;
  status?: TableStatus;
}

/**
 * Restaurant search filters
 */
export interface RestaurantSearchFilters {
  /** Search query (name, description) */
  query?: string;
  /** Filter by cuisine types */
  cuisine?: string[];
  /** Filter by price range */
  priceRange?: PriceRange[];
  /** Filter by minimum rating */
  minRating?: number;
  /** Filter by location (lat, lng, radius in km) */
  location?: GeoLocation & { radius: number };
  /** Filter by availability on date */
  date?: string;
  /** Filter by party size */
  partySize?: number;
}
