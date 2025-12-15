import type { RedisOptions } from 'ioredis';

export interface RedisClientConfig {
  url?: string;
  keyPrefix?: string;
  maxRetriesPerRequest?: number;
  /** Maximum number of connection retry attempts before giving up. Default: 10 */
  maxRetries?: number;
  retryDelayOnFailover?: number;
  enableReadyCheck?: boolean;
  lazyConnect?: boolean;
}

export interface RedisConnectionEvents {
  onConnect?: () => void;
  onError?: (err: Error) => void;
  onClose?: () => void;
  onReconnecting?: () => void;
}

export type { RedisOptions };
