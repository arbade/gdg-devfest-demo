import { randomUUID, createHash } from 'crypto';

import { Injectable, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

/**
 * Redis service for caching and distributed locking operations
 * Provides a wrapper around ioredis with proper lifecycle management
 */
@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly client: Redis;
  private readonly logger = new Logger(RedisService.name);
  // Note: Removed in-memory activeLocks Map - not compatible with distributed deployments
  // Lock ownership is now verified via hold:info keys stored in Redis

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
   * Acquire a distributed lock for a reservation slot
   * Uses SET NX EX pattern for atomic lock acquisition
   * @param restaurantId Restaurant UUID
   * @param slotStart Slot start time as ISO string
   * @param ttlSeconds Lock TTL in seconds (default 30)
   * @returns true if lock acquired, false if already locked
   */
  async acquireReservationLock(
    restaurantId: string,
    slotStart: string,
    ttlSeconds: number = 30,
  ): Promise<boolean> {
    const lockKey = this.getReservationLockKey(restaurantId, slotStart);
    const lockValue = `locked:${Date.now()}`;

    // SET NX EX - Set if Not eXists with EXpiry
    const result = await this.client.set(lockKey, lockValue, 'EX', ttlSeconds, 'NX');
    const acquired = result === 'OK';

    if (acquired) {
      this.logger.debug(`Acquired reservation lock [key hash: ${this.hashKey(lockKey)}]`);
    } else {
      this.logger.debug(`Failed to acquire reservation lock - already locked`);
    }

    return acquired;
  }

  /**
   * Release a distributed lock for a reservation slot
   * Works in distributed environments - no in-memory state required
   * Session ownership should be verified at the service layer using hold:info keys
   * @param restaurantId Restaurant UUID
   * @param slotStart Slot start time as ISO string
   * @returns true if lock was released, false if lock didn't exist
   */
  async releaseReservationLock(
    restaurantId: string,
    slotStart: string,
  ): Promise<boolean> {
    const lockKey = this.getReservationLockKey(restaurantId, slotStart);

    // Simply delete the lock - ownership verification happens at service layer
    // via hold:info keys which store sessionId
    const result = await this.client.del(lockKey);
    const released = result === 1;

    if (released) {
      this.logger.debug(`Released reservation lock`);
    } else {
      this.logger.debug(`No lock found to release`);
    }

    return released;
  }

  /**
   * Check if a reservation slot is currently locked
   * @param restaurantId Restaurant UUID
   * @param slotStart Slot start time as ISO string
   * @returns true if slot is locked
   */
  async isReservationLocked(restaurantId: string, slotStart: string): Promise<boolean> {
    const lockKey = this.getReservationLockKey(restaurantId, slotStart);
    return this.exists(lockKey);
  }

  /**
   * Extend the TTL of an existing reservation lock
   * Reserved for future use: extending hold time during checkout flow
   * @param restaurantId Restaurant UUID
   * @param slotStart Slot start time as ISO string
   * @param ttlSeconds New TTL in seconds
   * @returns true if extended, false if lock doesn't exist
   */
  async extendReservationLock(
    restaurantId: string,
    slotStart: string,
    ttlSeconds: number,
  ): Promise<boolean> {
    const lockKey = this.getReservationLockKey(restaurantId, slotStart);
    const result = await this.client.expire(lockKey, ttlSeconds);
    return result === 1;
  }

  /**
   * Generate lock key for a reservation slot
   * @param restaurantId Restaurant UUID
   * @param slotStart Slot start time
   * @returns Lock key string
   */
  private getReservationLockKey(restaurantId: string, slotStart: string): string {
    return `lock:reservation:${restaurantId}:${slotStart}`;
  }

  /**
   * Invalidate availability cache for a restaurant
   * @param restaurantId Restaurant UUID
   * @param date Optional specific date to invalidate
   */
  async invalidateAvailabilityCache(restaurantId: string, date?: string): Promise<void> {
    const pattern = date
      ? `availability:${restaurantId}:${date}:*`
      : `availability:${restaurantId}:*`;
    const deleted = await this.delPattern(pattern);
    this.logger.debug(`Invalidated ${deleted} availability cache entries`);
  }

  /**
   * Hash a key for safe logging (avoids exposing sensitive data)
   * @param key Key to hash
   * @returns Short hash for logging
   */
  private hashKey(key: string): string {
    return createHash('sha256').update(key).digest('hex').substring(0, 8);
  }

  onModuleDestroy() {
    this.client.disconnect();
    this.logger.log('Redis connection closed');
  }
}
