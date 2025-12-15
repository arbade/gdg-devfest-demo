/**
 * Waitlist Management Types
 *
 * @module @repo/shared-types/waitlist
 * @description
 * Shared type definitions for waitlist functionality across the platform.
 */


/**
 * Waitlist entry status enumeration
 */
export enum WaitlistStatus {
  WAITING = 'waiting',
  NOTIFIED = 'notified',
  SEATED = 'seated',
  LEFT = 'left',
}

/**
 * Waitlist entry DTO - matches backend WaitlistEntryDto
 * Used for API responses and frontend state management
 */
export interface WaitlistEntryDto {
  /** Unique identifier */
  id: string;
  /** Restaurant identifier */
  restaurantId: string;
  /** Guest name */
  guestName: string;
  /** Party size */
  partySize: number;
  /** Phone number for SMS notifications */
  phoneNumber?: string;
  /** Email address */
  email?: string;
  /** Time added to waitlist */
  addedAt: string;
  /** Estimated wait time in minutes */
  estimatedWaitMinutes: number;
  /** Current position in queue */
  position: number;
  /** Waitlist entry status */
  status: WaitlistStatus;
  /** Time when guest was notified */
  notifiedAt?: string;
  /** Time when guest was seated */
  seatedAt?: string;
  /** Time when guest left the waitlist */
  leftAt?: string;
  /** Additional notes about the guest */
  notes?: string;
  /** Staff member who added this entry */
  addedBy?: string;
  /** Staff member who notified this guest */
  notifiedBy?: string;
  /** Staff member who seated this guest */
  seatedBy?: string;
}

/**
 * Waitlist entry creation DTO
 */
export interface CreateWaitlistEntryDto {
  /** Guest name */
  guestName: string;
  /** Party size */
  partySize: number;
  /** Phone number for SMS notifications */
  phoneNumber?: string;
  /** Email address */
  email?: string;
  /** Additional notes */
  notes?: string;
}

/**
 * Waitlist entry update DTO
 */
export interface UpdateWaitlistEntryDto {
  /** Updated status */
  status?: WaitlistStatus;
  /** Updated party size */
  partySize?: number;
  /** Updated phone number */
  phoneNumber?: string;
  /** Updated email */
  email?: string;
  /** Updated notes */
  notes?: string;
}

/**
 * Seat guest from waitlist DTO
 */
export interface SeatFromWaitlistDto {
  /** Table ID to assign */
  tableId: string;
}

/**
 * Seat from waitlist response
 */
export interface SeatFromWaitlistResponse {
  /** Updated waitlist entry */
  waitlistEntry: WaitlistEntryDto;
  /** Table assignment details */
  tableAssignment: {
    tableId: string;
    tableName: string;
    status: string;
  };
}

/**
 * Waitlist summary for dashboard
 */
export interface WaitlistSummary {
  /** Total entries */
  total: number;
  /** Waiting entries */
  waiting: number;
  /** Notified entries */
  notified: number;
  /** Seated entries */
  seated: number;
  /** Average wait time in minutes */
  averageWaitTime: number;
}
