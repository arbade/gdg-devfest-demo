// Redis Client
export { getRedisClient, disconnectRedis, isRedisConnected, getRedisStatus } from './client';

// Key utilities and TTL constants
export { keys, TTL, buildPrefixedKey, getKeyPrefix } from './keys';

// Types
export type { RedisClientConfig, RedisConnectionEvents, RedisOptions } from './types';

// Re-export Redis type for convenience
export { default as Redis } from 'ioredis';
