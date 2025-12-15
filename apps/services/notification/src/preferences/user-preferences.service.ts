import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RedisService } from '../redis/redis.service';

/**
 * Notification preferences interface
 * Story 5.6: User Notification Preferences
 */
export interface NotificationPreferences {
  email: boolean;
  sms: boolean;
  push: boolean;
}

/**
 * Default notification preferences (AC3)
 * - Email: enabled (true)
 * - SMS: disabled (false)
 * - Push: enabled (true) - for future use
 */
export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  email: true,
  sms: false,
  push: true,
};

/**
 * Cache key prefix for user preferences
 */
const CACHE_KEY_PREFIX = 'user:prefs:notifications:';

/**
 * UserPreferencesService - Fetches user notification preferences from Auth Service
 * Story 5.6: User Notification Preferences
 *
 * AC2: Notification service respects preferences
 * AC3: Default preferences applied when not set
 * AC4: Guest users always receive notifications (bypass preferences)
 */
@Injectable()
export class UserPreferencesService {
  private readonly logger = new Logger(UserPreferencesService.name);
  private readonly authServiceUrl: string;
  private readonly cacheTtl: number;

  constructor(
    private readonly configService: ConfigService,
    private readonly redisService: RedisService,
  ) {
    this.authServiceUrl = this.configService.get<string>(
      'auth.serviceUrl',
      'http://localhost:3001',
    );
    this.cacheTtl = this.configService.get<number>(
      'auth.preferencesCacheTtl',
      300, // 5 minutes default
    );
  }

  /**
   * Get notification preferences for a user
   * AC2: Check user preferences before sending notifications
   * AC4: Guest users (userId=undefined/null) bypass preferences
   *
   * @param userId - User ID or undefined/null for guests
   * @returns NotificationPreferences or null for guests
   */
  async getNotificationPreferences(
    userId: string | undefined | null,
  ): Promise<NotificationPreferences | null> {
    // AC4: Guest users always receive notifications - return null to signal bypass
    if (!userId) {
      this.logger.debug('Guest user - bypassing preferences check');
      return null;
    }

    // Validate UUID format
    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(userId)) {
      this.logger.warn(`Invalid userId format: ${userId}`);
      return DEFAULT_NOTIFICATION_PREFERENCES;
    }

    try {
      // 1. Check Redis cache
      const cacheKey = `${CACHE_KEY_PREFIX}${userId}`;
      const cached =
        await this.redisService.getJson<NotificationPreferences>(cacheKey);

      if (cached) {
        this.logger.debug(`Cache hit for user preferences: ${userId}`);
        return cached;
      }

      // 2. Fetch from Auth Service
      this.logger.debug(`Fetching preferences from Auth Service: ${userId}`);
      const preferences = await this.fetchFromAuthService(userId);

      // 3. Cache the result
      if (preferences) {
        await this.redisService.setJson(cacheKey, preferences, this.cacheTtl);
        this.logger.debug(`Cached preferences for user ${userId} (TTL: ${this.cacheTtl}s)`);
      }

      return preferences;
    } catch (error) {
      // Edge case: Auth Service unavailable - use defaults and log warning
      this.logger.warn(
        `Failed to fetch preferences for user ${userId}, using defaults`,
        error instanceof Error ? error.message : error,
      );
      return DEFAULT_NOTIFICATION_PREFERENCES;
    }
  }

  /**
   * Fetch user preferences from Auth Service
   * @param userId - User ID
   * @returns NotificationPreferences or defaults if not found
   */
  private async fetchFromAuthService(
    userId: string,
  ): Promise<NotificationPreferences> {
    const url = `${this.authServiceUrl}/api/v1/users/${userId}`;

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          // Internal service-to-service call - no auth needed for now
          // In production, add service-to-service auth token
        },
        signal: AbortSignal.timeout(5000), // 5 second timeout
      });

      if (response.status === 404) {
        // User not found (deleted?) - use defaults
        this.logger.warn(`User ${userId} not found in Auth Service`);
        return DEFAULT_NOTIFICATION_PREFERENCES;
      }

      if (!response.ok) {
        throw new Error(`Auth Service returned ${response.status}`);
      }

      // H3: Handle malformed JSON responses gracefully
      let userData: Record<string, unknown>;
      try {
        userData = await response.json();
      } catch (parseError) {
        this.logger.warn(
          `Failed to parse Auth Service response for user ${userId}`,
          parseError instanceof Error ? parseError.message : parseError,
        );
        return DEFAULT_NOTIFICATION_PREFERENCES;
      }

      // Extract notification preferences from user data
      const userPreferences = userData?.preferences as Record<string, unknown> | undefined;
      const notifications = userPreferences?.notifications as Record<string, boolean> | undefined;

      if (!notifications) {
        this.logger.debug(`No notification preferences set for user ${userId}, using defaults`);
        return DEFAULT_NOTIFICATION_PREFERENCES;
      }

      // Merge with defaults to ensure all fields exist
      return {
        email: notifications.email ?? DEFAULT_NOTIFICATION_PREFERENCES.email,
        sms: notifications.sms ?? DEFAULT_NOTIFICATION_PREFERENCES.sms,
        push: notifications.push ?? DEFAULT_NOTIFICATION_PREFERENCES.push,
      };
    } catch (error) {
      if (error instanceof Error && error.name === 'TimeoutError') {
        this.logger.warn(`Auth Service request timed out for user ${userId}`);
      }
      throw error;
    }
  }

  /**
   * Check if email notifications are enabled for a user
   * @param userId - User ID or undefined/null for guests
   * @returns true if email should be sent
   */
  async isEmailEnabled(userId: string | undefined | null): Promise<boolean> {
    // Guests always receive email
    if (!userId) return true;

    const prefs = await this.getNotificationPreferences(userId);
    return prefs?.email ?? DEFAULT_NOTIFICATION_PREFERENCES.email;
  }

  /**
   * Check if SMS notifications are enabled for a user
   * @param userId - User ID or undefined/null for guests
   * @returns true if SMS should be sent
   */
  async isSmsEnabled(userId: string | undefined | null): Promise<boolean> {
    // Guests always receive SMS (if phone provided)
    if (!userId) return true;

    const prefs = await this.getNotificationPreferences(userId);
    return prefs?.sms ?? DEFAULT_NOTIFICATION_PREFERENCES.sms;
  }

  /**
   * Invalidate cached preferences for a user
   * Called when unsubscribe webhook is received
   * @param userId - User ID
   */
  async invalidateCache(userId: string): Promise<void> {
    const cacheKey = `${CACHE_KEY_PREFIX}${userId}`;
    await this.redisService.del(cacheKey);
    this.logger.debug(`Invalidated preferences cache for user ${userId}`);
  }
}
