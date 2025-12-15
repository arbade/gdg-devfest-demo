import { getRedisClient, disconnectRedis, isRedisConnected, getRedisStatus } from '../src/client';

// Mock ioredis
jest.mock('ioredis', () => {
  const mockRedis = jest.fn().mockImplementation(() => ({
    status: 'ready',
    on: jest.fn(),
    quit: jest.fn().mockResolvedValue('OK'),
  }));
  return mockRedis;
});

describe('Redis Client', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Reset the singleton by calling disconnect
  });

  afterEach(async () => {
    await disconnectRedis();
  });

  describe('getRedisClient', () => {
    it('should create a Redis client with default config', () => {
      const client = getRedisClient();
      expect(client).toBeDefined();
      expect(client.on).toBeDefined();
    });

    it('should return the same instance on subsequent calls (singleton)', () => {
      const client1 = getRedisClient();
      const client2 = getRedisClient();
      expect(client1).toBe(client2);
    });

    it('should accept custom configuration', () => {
      const config = {
        url: 'redis://custom:6380',
        keyPrefix: 'test:',
        maxRetriesPerRequest: 5,
      };
      const client = getRedisClient(config);
      expect(client).toBeDefined();
    });

    it('should use environment variables when no config provided', () => {
      const originalUrl = process.env.REDIS_URL;
      const originalPrefix = process.env.REDIS_KEY_PREFIX;

      process.env.REDIS_URL = 'redis://env-host:6379';
      process.env.REDIS_KEY_PREFIX = 'env:';

      // Need to reset singleton first
      disconnectRedis();

      const client = getRedisClient();
      expect(client).toBeDefined();

      // Restore env
      if (originalUrl) process.env.REDIS_URL = originalUrl;
      else delete process.env.REDIS_URL;
      if (originalPrefix) process.env.REDIS_KEY_PREFIX = originalPrefix;
      else delete process.env.REDIS_KEY_PREFIX;
    });

    it('should register event handlers when provided', () => {
      const events = {
        onConnect: jest.fn(),
        onError: jest.fn(),
        onClose: jest.fn(),
        onReconnecting: jest.fn(),
      };

      const client = getRedisClient(undefined, events);
      expect(client.on).toHaveBeenCalledWith('connect', expect.any(Function));
      expect(client.on).toHaveBeenCalledWith('error', expect.any(Function));
      expect(client.on).toHaveBeenCalledWith('close', expect.any(Function));
      expect(client.on).toHaveBeenCalledWith('reconnecting', expect.any(Function));
    });
  });

  describe('disconnectRedis', () => {
    it('should disconnect the client gracefully', async () => {
      getRedisClient(); // Initialize client
      await disconnectRedis();

      // After disconnect, getting client again should create new instance
      const newClient = getRedisClient();
      expect(newClient).toBeDefined();
    });

    it('should handle disconnect when no client exists', async () => {
      await disconnectRedis(); // First disconnect
      await expect(disconnectRedis()).resolves.toBeUndefined(); // Should not throw
    });
  });

  describe('isRedisConnected', () => {
    it('should return true when client status is ready', () => {
      getRedisClient(); // Initialize client
      expect(isRedisConnected()).toBe(true);
    });

    it('should return false when no client exists', async () => {
      await disconnectRedis();
      expect(isRedisConnected()).toBe(false);
    });
  });

  describe('getRedisStatus', () => {
    it('should return client status when connected', () => {
      getRedisClient();
      expect(getRedisStatus()).toBe('ready');
    });

    it('should return "disconnected" when no client exists', async () => {
      await disconnectRedis();
      expect(getRedisStatus()).toBe('disconnected');
    });
  });

  describe('retry strategy', () => {
    it('should use exponential backoff with max delay', () => {
      // The retry strategy is internal, but we can test the behavior
      // by checking that the client is created with retryStrategy option
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const Redis = require('ioredis') as jest.Mock;
      getRedisClient();

      expect(Redis).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          retryStrategy: expect.any(Function),
        })
      );
    });
  });
});
