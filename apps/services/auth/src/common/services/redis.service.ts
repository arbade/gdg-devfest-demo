/**
 * Redis service for auth-related token operations
 * @module @repo/auth-service/common/services/redis
 */

import { Injectable, OnModuleDestroy, OnModuleInit, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { randomBytes } from 'crypto';

/**
 * Redis key prefixes for different token types
 */
export const REDIS_KEYS = {
  EMAIL_VERIFICATION: 'verify:email:',
  PASSWORD_RESET: 'verify:password:',
  LOGIN_RATE_LIMIT: 'rate:login:',
  CONSUMED_TOKEN: 'token:consumed:',
} as const;

/**
 * TTL values in seconds
 */
export const TOKEN_TTL = {
  EMAIL_VERIFICATION: 86400, // 24 hours
  PASSWORD_RESET: 3600, // 1 hour
  LOGIN_RATE_LIMIT: 900, // 15 minutes
  CONSUMED_TOKEN: 3600, // 1 hour - window for detecting token reuse
} as const;

/**
 * Rate limiting configuration
 */
export const RATE_LIMIT = {
  MAX_LOGIN_ATTEMPTS: 5,
  WINDOW_SECONDS: 900, // 15 minutes
} as const;

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private redis: Redis | null = null;
  private keyPrefix: string;

  constructor(private readonly configService: ConfigService) {
    this.keyPrefix = this.configService.get<string>('redis.keyPrefix') || 'dev:';
  }

  async onModuleInit() {
    const redisUrl = this.configService.get<string>('redis.url');
    if (redisUrl) {
      try {
        this.redis = new Redis(redisUrl);
        this.logger.log('Redis connected successfully');
      } catch (error) {
        this.logger.error('Failed to connect to Redis', error);
      }
    } else {
      this.logger.warn('Redis URL not configured - token storage disabled');
    }
  }

  async onModuleDestroy() {
    if (this.redis) {
      await this.redis.quit();
      this.logger.log('Redis disconnected');
    }
  }

  /**
   * Generate a secure random verification token (32-byte hex string)
   * @returns 64-character hex string
   */
  generateVerificationToken(): string {
    return randomBytes(32).toString('hex');
  }

  /**
   * Store an email verification token in Redis
   * Key format: {prefix}verify:email:{token}
   * Value: userId
   * TTL: 24 hours (86400 seconds)
   *
   * @param token - The verification token
   * @param userId - The user ID to associate with the token
   * @throws Error if Redis is not available (fail-fast for critical auth operations)
   */
  async storeEmailVerificationToken(token: string, userId: string): Promise<void> {
    if (!this.redis) {
      this.logger.error('Redis not available - cannot store email verification token');
      throw new Error('Email verification service unavailable. Please try again later.');
    }

    const key = `${this.keyPrefix}${REDIS_KEYS.EMAIL_VERIFICATION}${token}`;
    await this.redis.setex(key, TOKEN_TTL.EMAIL_VERIFICATION, userId);
    this.logger.debug(`Stored email verification token for user ${userId}`);
  }

  /**
   * Retrieve and validate an email verification token
   * @param token - The verification token to validate
   * @returns The userId if valid, null if invalid or expired
   */
  async getEmailVerificationToken(token: string): Promise<string | null> {
    if (!this.redis) {
      this.logger.warn('Redis not available - cannot verify token');
      return null;
    }

    const key = `${this.keyPrefix}${REDIS_KEYS.EMAIL_VERIFICATION}${token}`;
    return this.redis.get(key);
  }

  /**
   * Delete an email verification token (single-use)
   * @param token - The token to delete
   */
  async deleteEmailVerificationToken(token: string): Promise<void> {
    if (!this.redis) return;

    const key = `${this.keyPrefix}${REDIS_KEYS.EMAIL_VERIFICATION}${token}`;
    await this.redis.del(key);
  }

  /**
   * Store a password reset token in Redis
   * Key format: {prefix}verify:password:{token}
   * Value: userId
   * TTL: 1 hour (3600 seconds)
   *
   * @param token - The reset token
   * @param userId - The user ID to associate with the token
   * @throws Error if Redis is not available (fail-safe for security-critical operation)
   */
  async storePasswordResetToken(token: string, userId: string): Promise<void> {
    if (!this.redis) {
      this.logger.error('Redis not available - cannot store password reset token (fail-safe)');
      throw new Error('Password reset service unavailable. Please try again later.');
    }

    const key = `${this.keyPrefix}${REDIS_KEYS.PASSWORD_RESET}${token}`;
    await this.redis.setex(key, TOKEN_TTL.PASSWORD_RESET, userId);
    this.logger.debug(`Stored password reset token for user ${userId}`);
  }

  /**
   * Retrieve a password reset token
   * @param token - The reset token to validate
   * @returns The userId if valid, null if invalid or expired
   * @throws Error if Redis is not available (fail-safe for security-critical operation)
   */
  async getPasswordResetToken(token: string): Promise<string | null> {
    if (!this.redis) {
      this.logger.error('Redis not available - cannot validate password reset token (fail-safe)');
      throw new Error('Password reset service unavailable. Please try again later.');
    }

    const key = `${this.keyPrefix}${REDIS_KEYS.PASSWORD_RESET}${token}`;
    return this.redis.get(key);
  }

  /**
   * Delete a password reset token (consume after use)
   * @param token - The token to delete
   * @throws Error if Redis is not available (fail-safe for security-critical operation)
   */
  async deletePasswordResetToken(token: string): Promise<void> {
    if (!this.redis) {
      this.logger.error('Redis not available - cannot delete password reset token (fail-safe)');
      throw new Error('Password reset service unavailable. Please try again later.');
    }

    const key = `${this.keyPrefix}${REDIS_KEYS.PASSWORD_RESET}${token}`;
    await this.redis.del(key);
    this.logger.debug(`Deleted password reset token: ${token.substring(0, 8)}...`);
  }

  /**
   * Check if Redis is connected
   */
  isConnected(): boolean {
    return this.redis !== null && this.redis.status === 'ready';
  }

  // ============================================================================
  // Rate Limiting Methods (Login Brute Force Protection)
  // ============================================================================

  /**
   * Increment login attempts counter for an email
   * @param email - The email to track attempts for
   * @returns Current attempt count after increment
   */
  async incrementLoginAttempts(email: string): Promise<number> {
    if (!this.redis) {
      this.logger.warn('Redis not available - rate limiting disabled');
      return 0;
    }

    const key = `${this.keyPrefix}${REDIS_KEYS.LOGIN_RATE_LIMIT}${email.toLowerCase()}`;
    const attempts = await this.redis.incr(key);

    // Set expiry only on first attempt
    if (attempts === 1) {
      await this.redis.expire(key, RATE_LIMIT.WINDOW_SECONDS);
    }

    this.logger.debug(`Login attempt ${attempts} for ${email}`);
    return attempts;
  }

  /**
   * Get current login attempts count for an email
   * @param email - The email to check
   * @returns Current attempt count (0 if none)
   * @throws Error if Redis is unavailable (fail-safe for security)
   */
  async getLoginAttempts(email: string): Promise<number> {
    if (!this.redis) {
      // SECURITY: Fail-safe - don't allow login attempts without rate limiting
      this.logger.error('Redis not available - rate limiting check failed (fail-safe)');
      throw new Error('Authentication service temporarily unavailable. Please try again later.');
    }

    const key = `${this.keyPrefix}${REDIS_KEYS.LOGIN_RATE_LIMIT}${email.toLowerCase()}`;
    const attempts = await this.redis.get(key);
    return attempts ? parseInt(attempts, 10) : 0;
  }

  /**
   * Get remaining TTL for rate limit window
   * @param email - The email to check
   * @returns Remaining seconds, or -1 if no limit exists
   * @throws Error if Redis is unavailable
   */
  async getLoginAttemptsRemainingTTL(email: string): Promise<number> {
    if (!this.redis) {
      this.logger.error('Redis not available - cannot get rate limit TTL');
      throw new Error('Authentication service temporarily unavailable. Please try again later.');
    }

    const key = `${this.keyPrefix}${REDIS_KEYS.LOGIN_RATE_LIMIT}${email.toLowerCase()}`;
    return this.redis.ttl(key);
  }

  /**
   * Clear login attempts counter (call on successful login)
   * @param email - The email to clear attempts for
   */
  async clearLoginAttempts(email: string): Promise<void> {
    if (!this.redis) return;

    const key = `${this.keyPrefix}${REDIS_KEYS.LOGIN_RATE_LIMIT}${email.toLowerCase()}`;
    await this.redis.del(key);
    this.logger.debug(`Cleared login attempts for ${email}`);
  }

  /**
   * Check if login is rate limited for an email
   * @param email - The email to check
   * @returns true if rate limited, false otherwise
   */
  async isLoginRateLimited(email: string): Promise<boolean> {
    const attempts = await this.getLoginAttempts(email);
    return attempts >= RATE_LIMIT.MAX_LOGIN_ATTEMPTS;
  }

  // ============================================================================
  // Token Consumption Tracking (Refresh Token Reuse Detection - AC4, AC5)
  // ============================================================================

  /**
   * Atomically consume a token if not already consumed (AC4, AC5)
   * Uses SETNX for atomic check-and-mark to prevent race conditions
   * @param tokenHash - Hash of the token to consume
   * @returns true if token was consumed (first request), false if already consumed
   * @throws Error if Redis is unavailable (fail-safe for security)
   */
  async consumeTokenIfNotConsumed(tokenHash: string): Promise<boolean> {
    if (!this.redis) {
      // SECURITY: Fail-safe - reject all requests without reuse checking
      this.logger.error('Redis not available - token consumption failed (fail-safe)');
      throw new Error('Token validation service unavailable. Please try again later.');
    }

    const key = `${this.keyPrefix}${REDIS_KEYS.CONSUMED_TOKEN}${tokenHash}`;

    // SETNX is atomic: returns 1 if key was set (first request), 0 if already exists
    const result = await this.redis.setnx(key, '1');

    if (result === 1) {
      // First request - set TTL and return success
      await this.redis.expire(key, TOKEN_TTL.CONSUMED_TOKEN);
      this.logger.debug(`Token consumed atomically: ${tokenHash.substring(0, 8)}...`);
      return true;
    }

    // Token was already consumed (concurrent/replay attack)
    this.logger.warn(`Token reuse attempt detected: ${tokenHash.substring(0, 8)}...`);
    return false;
  }

  /**
   * Mark a refresh token as consumed (used for rotation)
   * Prevents token reuse attacks by tracking consumed tokens
   * @param tokenHash - Hash of the consumed token
   * @throws Error if Redis is unavailable (fail-safe for security)
   * @deprecated Use consumeTokenIfNotConsumed() for atomic operation
   */
  async markTokenConsumed(tokenHash: string): Promise<void> {
    if (!this.redis) {
      // SECURITY: Fail-safe - don't allow token operations without tracking
      this.logger.error('Redis not available - cannot mark token consumed (fail-safe)');
      throw new Error('Token validation service unavailable. Please try again later.');
    }

    const key = `${this.keyPrefix}${REDIS_KEYS.CONSUMED_TOKEN}${tokenHash}`;
    await this.redis.setex(key, TOKEN_TTL.CONSUMED_TOKEN, '1');
    this.logger.debug(`Marked token as consumed: ${tokenHash.substring(0, 8)}...`);
  }

  /**
   * Check if a token has already been consumed (reuse detection)
   * @param tokenHash - Hash of the token to check
   * @returns true if token was already consumed, false otherwise
   * @throws Error if Redis is unavailable (fail-safe for security)
   */
  async isTokenConsumed(tokenHash: string): Promise<boolean> {
    if (!this.redis) {
      // SECURITY: Fail-safe - reject all requests without reuse checking
      this.logger.error('Redis not available - token reuse check failed (fail-safe)');
      throw new Error('Token validation service unavailable. Please try again later.');
    }

    const key = `${this.keyPrefix}${REDIS_KEYS.CONSUMED_TOKEN}${tokenHash}`;
    const result = await this.redis.get(key);
    return result !== null;
  }
}
