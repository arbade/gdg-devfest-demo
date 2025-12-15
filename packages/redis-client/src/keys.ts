/**
 * TTL constants in seconds for different key types
 * Based on architecture document caching strategy
 */
export const TTL = {
  /** User session - 7 days */
  SESSION: 7 * 24 * 60 * 60,
  /** Rate limiting counter - 1 minute */
  RATE_LIMIT: 60,
  /** Slot lock during checkout - 3 minutes */
  SLOT_LOCK: 3 * 60,
  /** Restaurant details cache - 5 minutes */
  RESTAURANT_CACHE: 5 * 60,
  /** Availability cache - 30 seconds */
  AVAILABILITY_CACHE: 30,
} as const;

/**
 * Key builder functions for consistent key patterns
 * All keys should be used with TTL constants
 */
export const keys = {
  /**
   * Session key for user sessions
   * TTL: 7 days
   * @param userId - User ID
   * @returns Key in format: session:{userId}
   */
  session: (userId: string): string => `session:${userId}`,

  /**
   * Rate limiting key for tracking API request counts
   * TTL: 1 minute
   * @param ip - Client IP address
   * @param endpoint - API endpoint path
   * @returns Key in format: rate:{ip}:{endpoint}
   */
  rateLimit: (ip: string, endpoint: string): string => `rate:${ip}:${endpoint}`,

  /**
   * Distributed lock key for reservation slot holding
   * TTL: 3 minutes
   * @param restaurantId - Restaurant ID
   * @param slotStart - Slot start time (ISO string or timestamp)
   * @returns Key in format: lock:slot:{restaurantId}:{slotStart}
   */
  slotLock: (restaurantId: string, slotStart: string): string =>
    `lock:slot:${restaurantId}:${slotStart}`,

  /**
   * Cache key for restaurant details
   * TTL: 5 minutes
   * @param id - Restaurant ID
   * @returns Key in format: cache:restaurant:{id}
   */
  restaurantCache: (id: string): string => `cache:restaurant:${id}`,

  /**
   * Cache key for availability data
   * TTL: 30 seconds
   * @param restaurantId - Restaurant ID
   * @param date - Date string (YYYY-MM-DD format)
   * @returns Key in format: cache:availability:{restaurantId}:{date}
   */
  availabilityCache: (restaurantId: string, date: string): string =>
    `cache:availability:${restaurantId}:${date}`,
};

/**
 * Build a prefixed key manually (useful when not using ioredis keyPrefix option)
 * @param prefix - Environment prefix (e.g., 'dev:', 'staging:', 'prod:')
 * @param key - The key to prefix
 * @returns Prefixed key
 */
export function buildPrefixedKey(prefix: string, key: string): string {
  return `${prefix}${key}`;
}

/**
 * Get the current key prefix from environment
 * @returns The key prefix or empty string if not set
 */
export function getKeyPrefix(): string {
  return process.env.REDIS_KEY_PREFIX || '';
}
