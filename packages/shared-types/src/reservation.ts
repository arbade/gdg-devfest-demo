/**
 * Reservation-related type definitions
 * @module @repo/shared-types/reservation
 */

import { BaseEntity, ISODateString, UUID } from './common';

// =============================================================================
// Common Requests Types (Story 4.11)
// =============================================================================

/**
 * Celebration type for special occasions
 */
export type CelebrationType = 'birthday' | 'anniversary' | 'engagement' | 'other';

/**
 * Celebration details for special occasions
 */
export interface CelebrationDetails {
  /** Type of celebration */
  type: CelebrationType;
  /** Additional details (for 'other' type) */
  details?: string;
}

/**
 * Dietary restriction options
 */
export interface DietaryRestrictions {
  /** Vegetarian diet */
  vegetarian?: boolean;
  /** Vegan diet */
  vegan?: boolean;
  /** Gluten-free requirement */
  glutenFree?: boolean;
  /** Nut allergy */
  nutAllergy?: boolean;
  /** Other dietary restrictions (free text) */
  other?: string;
}

/**
 * Common/quick-select requests structure (Story 4.11)
 * Stored as JSONB alongside free-text specialRequests
 */
export interface CommonRequests {
  /** High chair needed for infant/toddler */
  highChair?: boolean;
  /** Wheelchair accessible seating required */
  wheelchairAccessible?: boolean;
  /** Celebrating a special occasion */
  celebration?: CelebrationDetails;
  /** Dietary restrictions */
  dietaryRestrictions?: DietaryRestrictions;
}

/**
 * Reservation status
 */
export enum ReservationStatus {
  /** Awaiting confirmation */
  PENDING = 'pending',
  /** Confirmed by restaurant */
  CONFIRMED = 'confirmed',
  /** Guest has been seated */
  SEATED = 'seated',
  /** Reservation completed */
  COMPLETED = 'completed',
  /** Cancelled by guest or restaurant */
  CANCELLED = 'cancelled',
  /** Guest did not show up */
  NO_SHOW = 'no-show',
}

/**
 * Reservation source/channel
 */
export enum ReservationSource {
  /** Website booking */
  WEB = 'web',
  /** Phone booking */
  PHONE = 'phone',
  /** Walk-in */
  WALK_IN = 'walk-in',
  /** Partner platform */
  PARTNER = 'partner',
}

/**
 * Guest information for reservation
 */
export interface GuestInfo {
  /** Guest name */
  name: string;
  /** Guest email */
  email: string;
  /** Guest phone */
  phone: string;
}

/**
 * Available time slot
 */
export interface TimeSlot {
  /** Slot start time */
  startTime: Date;
  /** Slot end time */
  endTime: Date;
  /** Available tables for this slot */
  availableTables: number;
  /** Is slot available */
  isAvailable: boolean;
}

/**
 * Alias for TimeSlot (for backward compatibility and AC compliance)
 */
export type Slot = TimeSlot;

/**
 * Reservation entity
 */
export interface Reservation extends BaseEntity {
  /** Restaurant ID */
  restaurantId: UUID;
  /** Restaurant information */
  restaurant?: {
    id: UUID;
    name: string;
  };
  /** Assigned table ID (may be null until seated) */
  tableId: UUID | null;
  /** User ID (null for guest bookings) */
  userId: UUID | null;
  /** Guest information */
  guestInfo: GuestInfo;
  /** Party size */
  partySize: number;
  /** Reservation start time */
  slotStart: Date;
  /** Reservation end time */
  slotEnd: Date;
  /** Current status */
  status: ReservationStatus;
  /** Special requests (free-text) */
  specialRequests: string | null;
  /** Common/quick-select requests (structured) - Story 4.11 */
  commonRequests: CommonRequests | null;
  /** Booking source */
  source: ReservationSource;
  /** Confirmation code */
  confirmationCode: string;
  /** Cancellation timestamp */
  cancelledAt: Date | null;
  /** Cancellation reason */
  cancelReason: string | null;
}

/**
 * Reservation summary (for list views)
 */
export interface ReservationSummary {
  id: UUID;
  restaurantId: UUID;
  restaurantName: string;
  guestName: string;
  partySize: number;
  slotStart: Date;
  status: ReservationStatus;
  confirmationCode: string;
}

/**
 * Create reservation request
 */
export interface CreateReservationDto {
  /** Restaurant ID */
  restaurantId: UUID;
  /** Guest information */
  guestInfo: GuestInfo;
  /** Party size */
  partySize: number;
  /** Requested date (YYYY-MM-DD) */
  date: string;
  /** Requested time (HH:mm) */
  time: string;
  /** Special requests (free-text) */
  specialRequests?: string;
  /** Common/quick-select requests (structured) - Story 4.11 */
  commonRequests?: CommonRequests;
}

/**
 * Create guest reservation request (Story 2.12)
 * Used when a non-registered user makes a reservation
 * The reservation will have userId: null and rely on guest token for access
 */
export interface CreateGuestReservationDto {
  /** Restaurant ID */
  restaurantId: UUID;
  /** Guest name (required) */
  guestName: string;
  /** Guest email (required, for confirmation) */
  guestEmail: string;
  /** Guest phone (required, E.164 format) */
  guestPhone: string;
  /** Party size */
  partySize: number;
  /** Requested date (YYYY-MM-DD) */
  date: string;
  /** Requested time (HH:mm) */
  time: string;
  /** Special requests (free-text) */
  specialRequests?: string;
  /** Common/quick-select requests (structured) - Story 4.11 */
  commonRequests?: CommonRequests;
  /** Booking source (defaults to 'web') */
  source?: ReservationSource;
}

/**
 * Update reservation request
 */
export interface UpdateReservationDto {
  /** Guest information */
  guestInfo?: Partial<GuestInfo>;
  /** Party size */
  partySize?: number;
  /** Requested date (YYYY-MM-DD) */
  date?: string;
  /** Requested time (HH:mm) */
  time?: string;
  /** Special requests (free-text) */
  specialRequests?: string;
  /** Common/quick-select requests (structured) - Story 4.11 */
  commonRequests?: CommonRequests;
}

/**
 * Cancel reservation request
 */
export interface CancelReservationDto {
  /** Cancellation reason */
  reason?: string;
}

/**
 * Confirm reservation request (for restaurant staff)
 */
export interface ConfirmReservationDto {
  /** Assigned table ID */
  tableId?: UUID;
  /** Notes for staff */
  staffNotes?: string;
}

/**
 * Seat guest request
 */
export interface SeatGuestDto {
  /** Table ID to seat at */
  tableId: UUID;
}

/**
 * Availability check request
 */
export interface CheckAvailabilityDto {
  /** Restaurant ID */
  restaurantId: UUID;
  /** Date to check (YYYY-MM-DD) */
  date: string;
  /** Party size */
  partySize: number;
}

/**
 * Availability response
 */
export interface AvailabilityResponse {
  /** Restaurant ID */
  restaurantId: UUID;
  /** Date checked */
  date: string;
  /** Party size */
  partySize: number;
  /** Available time slots */
  slots: TimeSlot[];
}

/**
 * Hold slot request (temporary reservation)
 */
export interface HoldSlotDto {
  /** Restaurant ID */
  restaurantId: UUID;
  /** Date (YYYY-MM-DD) */
  date: string;
  /** Time (HH:mm) */
  time: string;
  /** Party size */
  partySize: number;
}

/**
 * Hold slot response
 */
export interface HoldSlotResponse {
  /** Hold ID */
  holdId: UUID;
  /** Expiration time */
  expiresAt: Date;
  /** Held slot details */
  slot: TimeSlot;
}

/**
 * Reservation filters
 */
export interface ReservationFilters {
  /** Filter by restaurant */
  restaurantId?: UUID;
  /** Filter by user */
  userId?: UUID;
  /** Filter by status */
  status?: ReservationStatus[];
  /** Filter by date range start */
  dateFrom?: ISODateString;
  /** Filter by date range end */
  dateTo?: ISODateString;
  /** Search by confirmation code */
  confirmationCode?: string;
  /** Search by guest name or email */
  guestSearch?: string;
}

/**
 * Waitlist entry
 */
export interface WaitlistEntry extends BaseEntity {
  /** Restaurant ID */
  restaurantId: UUID;
  /** Guest information */
  guestInfo: GuestInfo;
  /** Party size */
  partySize: number;
  /** Requested date */
  requestedDate: Date;
  /** Estimated wait time (minutes) */
  estimatedWait: number | null;
  /** Position in queue */
  position: number;
  /** Entry status */
  status: 'waiting' | 'notified' | 'seated' | 'cancelled' | 'expired';
}
