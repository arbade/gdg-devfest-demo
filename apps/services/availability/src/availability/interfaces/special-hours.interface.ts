/**
 * Special hours configuration for specific dates
 * Allows overriding regular operating hours for holidays, events, etc.
 */
export interface SpecialHours {
  /** Date in YYYY-MM-DD format */
  date: string;
  /** Opening time (HH:mm format) or null if closed */
  openTime?: string | null;
  /** Closing time (HH:mm format) or null if closed */
  closeTime?: string | null;
  /** Whether the restaurant is closed on this date */
  isClosed: boolean;
  /** Optional reason for special hours (e.g., "Christmas Day", "Private Event") */
  reason?: string;
}
