/**
 * Peak hour configuration for a restaurant
 * During peak hours, different rules may apply
 */
export interface PeakHourConfig {
  /** Day of week (0=Sunday, 6=Saturday) */
  dayOfWeek: number;
  /** Start time of peak hour (HH:mm format) */
  startTime: string;
  /** End time of peak hour (HH:mm format) */
  endTime: string;
  /** Override minimum party size during peak hours */
  minPartySize?: number;
  /** Override slot duration during peak hours (minutes) */
  duration?: number;
}
