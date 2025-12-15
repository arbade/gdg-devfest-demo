import { Injectable, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

/**
 * Redis service for caching operations
 * Provides a wrapper around ioredis with proper lifecycle management
 */
@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly client: Redis;
  private readonly logger = new Logger(RedisService.name);

  constructor(private configService: ConfigService) {
    const redisUrl = this.configService.get<string>('redis.url');

    if (redisUrl) {
      this.client = new Redis(redisUrl);
    } else {
      this.client = new Redis({
        host: this.configService.get<string>('redis.host', 'localhost'),
        port: this.configService.get<number>('redis.port', 6379),
        password: this.configService.get<string>('redis.password') || undefined,
      });
    }

    this.client.on('connect', () => {
      this.logger.log('Redis connection established');
    });

    this.client.on('error', (error) => {
      this.logger.error('Redis connection error', error);
    });
  }

  /**
   * Get a value from cache
   * @param key Cache key
   * @returns Cached value or null
   */
  async get(key: string): Promise<string | null> {
    return this.client.get(key);
  }

  /**
   * Get and parse a JSON value from cache
   * @param key Cache key
   * @returns Parsed value or null
   */
  async getJson<T>(key: string): Promise<T | null> {
    const value = await this.client.get(key);
    if (!value) return null;
    try {
      return JSON.parse(value) as T;
    } catch {
      return null;
    }
  }

  /**
   * Set a value in cache
   * @param key Cache key
   * @param value Value to cache
   * @param ttlSeconds Optional TTL in seconds
   */
  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (ttlSeconds) {
      await this.client.setex(key, ttlSeconds, value);
    } else {
      await this.client.set(key, value);
    }
  }

  /**
   * Set a JSON value in cache
   * @param key Cache key
   * @param value Value to cache (will be JSON stringified)
   * @param ttlSeconds Optional TTL in seconds
   */
  async setJson<T>(key: string, value: T, ttlSeconds?: number): Promise<void> {
    const stringValue = JSON.stringify(value);
    await this.set(key, stringValue, ttlSeconds);
  }

  /**
   * Delete a key from cache
   * @param key Cache key
   */
  async del(key: string): Promise<void> {
    await this.client.del(key);
  }

  /**
   * Delete all keys matching a pattern
   * @param pattern Pattern to match (e.g., "availability:*")
   */
  async delPattern(pattern: string): Promise<number> {
    const keys = await this.client.keys(pattern);
    if (keys.length > 0) {
      return this.client.del(...keys);
    }
    return 0;
  }

  /**
   * Check if a key exists
   * @param key Cache key
   * @returns true if key exists
   */
  async exists(key: string): Promise<boolean> {
    const result = await this.client.exists(key);
    return result === 1;
  }

  /**
   * Get the underlying Redis client for advanced operations
   */
  getClient(): Redis {
    return this.client;
  }

  /**
   * Acquire a distributed lock for a slot
   * Uses SET NX EX pattern for atomic lock acquisition
   * @param restaurantId Restaurant UUID
   * @param slotStart Slot start time as ISO string
   * @param ttlSeconds Lock TTL in seconds (default 180 = 3 minutes)
   * @returns true if lock acquired, false if already locked
   */
  async acquireSlotLock(
    restaurantId: string,
    slotStart: string,
    ttlSeconds: number = 180,
  ): Promise<boolean> {
    const key = this.getSlotLockKey(restaurantId, slotStart);
    const lockValue = `locked:${Date.now()}`;

    // SET NX EX - Set if Not eXists with EXpiry
    const result = await this.client.set(key, lockValue, 'EX', ttlSeconds, 'NX');
    const acquired = result === 'OK';

    if (acquired) {
      this.logger.debug(`Acquired lock for ${key}`);
    } else {
      this.logger.debug(`Failed to acquire lock for ${key} - already locked`);
    }

    return acquired;
  }

  /**
   * Release a distributed lock for a slot
   * @param restaurantId Restaurant UUID
   * @param slotStart Slot start time as ISO string
   */
  async releaseSlotLock(restaurantId: string, slotStart: string): Promise<void> {
    const key = this.getSlotLockKey(restaurantId, slotStart);
    await this.client.del(key);
    this.logger.debug(`Released lock for ${key}`);
  }

  /**
   * Check if a slot is currently locked
   * @param restaurantId Restaurant UUID
   * @param slotStart Slot start time as ISO string
   * @returns true if slot is locked
   */
  async isSlotLocked(restaurantId: string, slotStart: string): Promise<boolean> {
    const key = this.getSlotLockKey(restaurantId, slotStart);
    return this.exists(key);
  }

  /**
   * Extend the TTL of an existing lock
   * @param restaurantId Restaurant UUID
   * @param slotStart Slot start time as ISO string
   * @param ttlSeconds New TTL in seconds
   * @returns true if extended, false if lock doesn't exist
   */
  async extendSlotLock(
    restaurantId: string,
    slotStart: string,
    ttlSeconds: number,
  ): Promise<boolean> {
    const key = this.getSlotLockKey(restaurantId, slotStart);
    const result = await this.client.expire(key, ttlSeconds);
    return result === 1;
  }

  /**
   * Generate lock key for a slot
   * @param restaurantId Restaurant UUID
   * @param slotStart Slot start time
   * @returns Lock key string
   */
  private getSlotLockKey(restaurantId: string, slotStart: string): string {
    return `lock:slot:${restaurantId}:${slotStart}`;
  }

  /**
   * Check if a reservation slot is held (checks reservation service's lock)
   * Uses the same key pattern as reservation service for compatibility
   * @param restaurantId Restaurant UUID
   * @param slotStart Slot start time as ISO string
   * @returns true if slot is held by reservation service
   */
  async isReservationHeld(restaurantId: string, slotStart: string): Promise<boolean> {
    const key = `lock:reservation:${restaurantId}:${slotStart}`;
    return this.exists(key);
  }

  /**
   * Batch check which reservation slots are held
   * Uses MGET for efficient O(N) Redis operation instead of N individual calls
   * @param restaurantId Restaurant UUID
   * @param slotTimes Array of slot start times as ISO strings
   * @returns Map of slotTime -> isHeld boolean
   */
  async batchCheckReservationHolds(
    restaurantId: string,
    slotTimes: string[],
  ): Promise<Map<string, boolean>> {
    if (slotTimes.length === 0) {
      return new Map();
    }

    const keys = slotTimes.map(
      (slotStart) => `lock:reservation:${restaurantId}:${slotStart}`,
    );

    // MGET returns null for keys that don't exist
    const results = await this.client.mget(...keys);

    const holdMap = new Map<string, boolean>();
    slotTimes.forEach((slotTime, index) => {
      holdMap.set(slotTime, results[index] !== null);
    });

    return holdMap;
  }

  /**
   * Batch get hold info data for multiple slots
   * Uses pipeline for efficient batch retrieval
   * @param restaurantId Restaurant UUID
   * @param slotTimes Array of slot start times as ISO strings
   * @returns Map of slotTime -> hold info (or null)
   */
  async batchGetSlotLockData(
    restaurantId: string,
    slotTimes: string[],
  ): Promise<Map<string, { sessionId?: string; partySize?: number; heldAt?: string } | null>> {
    if (slotTimes.length === 0) {
      return new Map();
    }

    const keys = slotTimes.map(
      (slotStart) => `hold:info:${restaurantId}:${slotStart}`,
    );

    // Use MGET for batch retrieval
    const results = await this.client.mget(...keys);

    const dataMap = new Map<string, { sessionId?: string; partySize?: number; heldAt?: string } | null>();
    slotTimes.forEach((slotTime, index) => {
      const value = results[index];
      if (value) {
        try {
          dataMap.set(slotTime, JSON.parse(value));
        } catch {
          dataMap.set(slotTime, null);
        }
      } else {
        dataMap.set(slotTime, null);
      }
    });

    return dataMap;
  }

  /**
   * Get hold info data (from reservation service's hold info key)
   * Used to check if the current session owns the hold
   * @param restaurantId Restaurant UUID
   * @param slotStart Slot start time as ISO string
   * @returns Hold info including sessionId, or null
   */
  async getSlotLockData(
    restaurantId: string,
    slotStart: string,
  ): Promise<{ sessionId?: string; partySize?: number; heldAt?: string } | null> {
    const key = `hold:info:${restaurantId}:${slotStart}`;
    return this.getJson<{ sessionId?: string; partySize?: number; heldAt?: string }>(key);
  }

  onModuleDestroy() {
    this.client.disconnect();
    this.logger.log('Redis connection closed');
  }
}
