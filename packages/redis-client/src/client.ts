import Redis from 'ioredis';

import type { RedisClientConfig, RedisConnectionEvents } from './types';

let client: Redis | null = null;

const DEFAULT_CONFIG: RedisClientConfig = {
  maxRetriesPerRequest: 3,
  maxRetries: 10,
  enableReadyCheck: true,
  lazyConnect: false,
};

/**
 * Get or create the Redis client singleton
 * Uses lazy initialization pattern to avoid connecting until first use
 */
export function getRedisClient(config?: RedisClientConfig, events?: RedisConnectionEvents): Redis {
  if (!client) {
    const redisUrl = config?.url || process.env.REDIS_URL || 'redis://localhost:6379';
    const keyPrefix = config?.keyPrefix || process.env.REDIS_KEY_PREFIX || '';
    const maxRetries = config?.maxRetries ?? DEFAULT_CONFIG.maxRetries ?? 10;

    client = new Redis(redisUrl, {
      maxRetriesPerRequest: config?.maxRetriesPerRequest ?? DEFAULT_CONFIG.maxRetriesPerRequest,
      enableReadyCheck: config?.enableReadyCheck ?? DEFAULT_CONFIG.enableReadyCheck,
      lazyConnect: config?.lazyConnect ?? DEFAULT_CONFIG.lazyConnect,
      keyPrefix,
      retryStrategy(times: number): number | null {
        // Stop retrying after maxRetries attempts
        if (times > maxRetries) {
          // eslint-disable-next-line no-console
          console.error(`Redis max retries (${maxRetries}) exceeded, giving up`);
          return null; // Stop retrying
        }
        // Exponential backoff with max delay of 2 seconds
        const delay = Math.min(times * 50, 2000);
        // eslint-disable-next-line no-console
        console.log(`Redis retry attempt ${times}/${maxRetries}, delay: ${delay}ms`);
        return delay;
      },
    });

    // Set up connection event handlers
    client.on('connect', () => {
      // eslint-disable-next-line no-console
      console.log('Redis connected');
      events?.onConnect?.();
    });

    client.on('error', (err: Error) => {
      // eslint-disable-next-line no-console
      console.error('Redis error:', err.message);
      events?.onError?.(err);
    });

    client.on('close', () => {
      // eslint-disable-next-line no-console
      console.log('Redis connection closed');
      events?.onClose?.();
    });

    client.on('reconnecting', () => {
      // eslint-disable-next-line no-console
      console.log('Redis reconnecting...');
      events?.onReconnecting?.();
    });
  }

  return client;
}

/**
 * Gracefully disconnect the Redis client
 * Implements OnModuleDestroy pattern for NestJS integration
 */
export async function disconnectRedis(): Promise<void> {
  if (client) {
    await client.quit();
    client = null;
    // eslint-disable-next-line no-console
    console.log('Redis disconnected gracefully');
  }
}

/**
 * Check if Redis client is connected
 */
export function isRedisConnected(): boolean {
  return client?.status === 'ready';
}

/**
 * Get current Redis client status
 */
export function getRedisStatus(): string {
  return client?.status || 'disconnected';
}
