import { Test, type TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';

import { RedisService, REDIS_KEYS, TOKEN_TTL, RATE_LIMIT } from '../redis.service';

// Mock Redis
const mockRedis = {
  setex: jest.fn(),
  get: jest.fn(),
  del: jest.fn(),
  incr: jest.fn(),
  expire: jest.fn(),
  ttl: jest.fn(),
  quit: jest.fn(),
  setnx: jest.fn(), // Added for atomic token consumption (H2 fix)
  status: 'ready',
};

jest.mock('ioredis', () => {
  return jest.fn().mockImplementation(() => mockRedis);
});

describe('RedisService', () => {
  let service: RedisService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RedisService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => {
              if (key === 'redis.url') return 'redis://localhost:6379';
              if (key === 'redis.keyPrefix') return 'test:';
              return undefined;
            }),
          },
        },
      ],
    }).compile();

    service = module.get<RedisService>(RedisService);

    // Initialize Redis connection
    await service.onModuleInit();
  });

  afterEach(async () => {
    await service.onModuleDestroy();
  });

  describe('generateVerificationToken', () => {
    it('should generate a 64-character hex string', () => {
      const token = service.generateVerificationToken();

      expect(token).toBeDefined();
      expect(token.length).toBe(64);
      expect(/^[a-f0-9]+$/i.test(token)).toBe(true);
    });

    it('should generate unique tokens', () => {
      const token1 = service.generateVerificationToken();
      const token2 = service.generateVerificationToken();

      expect(token1).not.toBe(token2);
    });
  });

  describe('storeEmailVerificationToken', () => {
    it('should store token with correct key format and TTL', async () => {
      const token = 'test-token-123';
      const userId = 'user-id-456';

      await service.storeEmailVerificationToken(token, userId);

      expect(mockRedis.setex).toHaveBeenCalledWith(
        `test:${REDIS_KEYS.EMAIL_VERIFICATION}${token}`,
        TOKEN_TTL.EMAIL_VERIFICATION,
        userId
      );
    });

    it('should use 24-hour TTL for email verification', async () => {
      await service.storeEmailVerificationToken('token', 'user');

      expect(mockRedis.setex).toHaveBeenCalledWith(
        expect.any(String),
        86400, // 24 hours in seconds
        expect.any(String)
      );
    });
  });

  describe('getEmailVerificationToken', () => {
    it('should retrieve userId for valid token', async () => {
      const token = 'valid-token';
      const userId = 'user-123';
      mockRedis.get.mockResolvedValue(userId);

      const result = await service.getEmailVerificationToken(token);

      expect(result).toBe(userId);
      expect(mockRedis.get).toHaveBeenCalledWith(`test:${REDIS_KEYS.EMAIL_VERIFICATION}${token}`);
    });

    it('should return null for expired/invalid token', async () => {
      mockRedis.get.mockResolvedValue(null);

      const result = await service.getEmailVerificationToken('invalid-token');

      expect(result).toBeNull();
    });
  });

  describe('deleteEmailVerificationToken', () => {
    it('should delete token from Redis', async () => {
      const token = 'token-to-delete';

      await service.deleteEmailVerificationToken(token);

      expect(mockRedis.del).toHaveBeenCalledWith(`test:${REDIS_KEYS.EMAIL_VERIFICATION}${token}`);
    });
  });

  describe('storePasswordResetToken', () => {
    it('should store password reset token with 1-hour TTL', async () => {
      const token = 'reset-token';
      const userId = 'user-id';

      await service.storePasswordResetToken(token, userId);

      expect(mockRedis.setex).toHaveBeenCalledWith(
        `test:${REDIS_KEYS.PASSWORD_RESET}${token}`,
        TOKEN_TTL.PASSWORD_RESET, // 3600 seconds
        userId
      );
    });
  });

  describe('isConnected', () => {
    it('should return true when Redis is ready', () => {
      expect(service.isConnected()).toBe(true);
    });
  });

  // ============================================================================
  // Token Consumption Tracking Tests (M4 - Code Review Fix)
  // ============================================================================

  describe('consumeTokenIfNotConsumed', () => {
    it('should consume token atomically and return true on first request', async () => {
      mockRedis.setnx.mockResolvedValue(1); // First request succeeds
      mockRedis.expire.mockResolvedValue(1);

      const result = await service.consumeTokenIfNotConsumed('token-hash-123');

      expect(result).toBe(true);
      expect(mockRedis.setnx).toHaveBeenCalledWith(
        `test:${REDIS_KEYS.CONSUMED_TOKEN}token-hash-123`,
        '1'
      );
      expect(mockRedis.expire).toHaveBeenCalledWith(
        `test:${REDIS_KEYS.CONSUMED_TOKEN}token-hash-123`,
        TOKEN_TTL.CONSUMED_TOKEN
      );
    });

    it('should return false when token already consumed (reuse detection)', async () => {
      mockRedis.setnx.mockResolvedValue(0); // Token already exists

      const result = await service.consumeTokenIfNotConsumed('token-hash-123');

      expect(result).toBe(false);
      expect(mockRedis.expire).not.toHaveBeenCalled(); // No TTL set on reuse
    });
  });

  describe('markTokenConsumed', () => {
    it('should store token hash with correct TTL', async () => {
      await service.markTokenConsumed('token-hash-456');

      expect(mockRedis.setex).toHaveBeenCalledWith(
        `test:${REDIS_KEYS.CONSUMED_TOKEN}token-hash-456`,
        TOKEN_TTL.CONSUMED_TOKEN,
        '1'
      );
    });
  });

  describe('isTokenConsumed', () => {
    it('should return true when token is consumed', async () => {
      mockRedis.get.mockResolvedValue('1');

      const result = await service.isTokenConsumed('token-hash-789');

      expect(result).toBe(true);
      expect(mockRedis.get).toHaveBeenCalledWith(`test:${REDIS_KEYS.CONSUMED_TOKEN}token-hash-789`);
    });

    it('should return false when token is not consumed', async () => {
      mockRedis.get.mockResolvedValue(null);

      const result = await service.isTokenConsumed('token-hash-new');

      expect(result).toBe(false);
    });
  });

  // ============================================================================
  // Password Reset Token Tests (Story 2.5)
  // ============================================================================

  describe('storePasswordResetToken', () => {
    it('should store token with correct key and TTL', async () => {
      await service.storePasswordResetToken('reset-token-abc', 'user-123');

      expect(mockRedis.setex).toHaveBeenCalledWith(
        `test:${REDIS_KEYS.PASSWORD_RESET}reset-token-abc`,
        TOKEN_TTL.PASSWORD_RESET,
        'user-123'
      );
    });
  });

  describe('getPasswordResetToken', () => {
    it('should return userId when token exists', async () => {
      mockRedis.get.mockResolvedValue('user-123');

      const result = await service.getPasswordResetToken('reset-token-abc');

      expect(result).toBe('user-123');
      expect(mockRedis.get).toHaveBeenCalledWith(
        `test:${REDIS_KEYS.PASSWORD_RESET}reset-token-abc`
      );
    });

    it('should return null when token does not exist or expired', async () => {
      mockRedis.get.mockResolvedValue(null);

      const result = await service.getPasswordResetToken('expired-token');

      expect(result).toBeNull();
    });
  });

  describe('deletePasswordResetToken', () => {
    it('should delete token from Redis', async () => {
      await service.deletePasswordResetToken('reset-token-abc');

      expect(mockRedis.del).toHaveBeenCalledWith(
        `test:${REDIS_KEYS.PASSWORD_RESET}reset-token-abc`
      );
    });
  });

  // ============================================================================
  // Rate Limiting Tests (M2 - Code Review Fix)
  // ============================================================================

  describe('incrementLoginAttempts', () => {
    it('should increment attempt counter and return new count', async () => {
      mockRedis.incr.mockResolvedValue(1);

      const result = await service.incrementLoginAttempts('test@example.com');

      expect(result).toBe(1);
      expect(mockRedis.incr).toHaveBeenCalledWith(
        `test:${REDIS_KEYS.LOGIN_RATE_LIMIT}test@example.com`
      );
    });

    it('should set expiry on first attempt', async () => {
      mockRedis.incr.mockResolvedValue(1);

      await service.incrementLoginAttempts('test@example.com');

      expect(mockRedis.expire).toHaveBeenCalledWith(
        `test:${REDIS_KEYS.LOGIN_RATE_LIMIT}test@example.com`,
        RATE_LIMIT.WINDOW_SECONDS
      );
    });

    it('should NOT set expiry on subsequent attempts', async () => {
      mockRedis.incr.mockResolvedValue(3); // Third attempt

      await service.incrementLoginAttempts('test@example.com');

      expect(mockRedis.expire).not.toHaveBeenCalled();
    });

    it('should normalize email to lowercase', async () => {
      mockRedis.incr.mockResolvedValue(1);

      await service.incrementLoginAttempts('TEST@EXAMPLE.COM');

      expect(mockRedis.incr).toHaveBeenCalledWith(
        `test:${REDIS_KEYS.LOGIN_RATE_LIMIT}test@example.com`
      );
    });
  });

  describe('getLoginAttempts', () => {
    it('should return attempt count for email', async () => {
      mockRedis.get.mockResolvedValue('3');

      const result = await service.getLoginAttempts('test@example.com');

      expect(result).toBe(3);
    });

    it('should return 0 when no attempts recorded', async () => {
      mockRedis.get.mockResolvedValue(null);

      const result = await service.getLoginAttempts('test@example.com');

      expect(result).toBe(0);
    });

    it('should normalize email to lowercase', async () => {
      mockRedis.get.mockResolvedValue('2');

      await service.getLoginAttempts('TEST@EXAMPLE.COM');

      expect(mockRedis.get).toHaveBeenCalledWith(
        `test:${REDIS_KEYS.LOGIN_RATE_LIMIT}test@example.com`
      );
    });
  });

  describe('getLoginAttemptsRemainingTTL', () => {
    it('should return remaining TTL in seconds', async () => {
      mockRedis.ttl.mockResolvedValue(600);

      const result = await service.getLoginAttemptsRemainingTTL('test@example.com');

      expect(result).toBe(600);
    });

    it('should return -1 when key does not exist', async () => {
      mockRedis.ttl.mockResolvedValue(-2);

      const result = await service.getLoginAttemptsRemainingTTL('test@example.com');

      expect(result).toBe(-2);
    });
  });

  describe('clearLoginAttempts', () => {
    it('should delete rate limit key', async () => {
      await service.clearLoginAttempts('test@example.com');

      expect(mockRedis.del).toHaveBeenCalledWith(
        `test:${REDIS_KEYS.LOGIN_RATE_LIMIT}test@example.com`
      );
    });

    it('should normalize email to lowercase', async () => {
      await service.clearLoginAttempts('TEST@EXAMPLE.COM');

      expect(mockRedis.del).toHaveBeenCalledWith(
        `test:${REDIS_KEYS.LOGIN_RATE_LIMIT}test@example.com`
      );
    });
  });

  describe('isLoginRateLimited', () => {
    it('should return true when at max attempts', async () => {
      mockRedis.get.mockResolvedValue(String(RATE_LIMIT.MAX_LOGIN_ATTEMPTS));

      const result = await service.isLoginRateLimited('test@example.com');

      expect(result).toBe(true);
    });

    it('should return true when over max attempts', async () => {
      mockRedis.get.mockResolvedValue(String(RATE_LIMIT.MAX_LOGIN_ATTEMPTS + 1));

      const result = await service.isLoginRateLimited('test@example.com');

      expect(result).toBe(true);
    });

    it('should return false when under max attempts', async () => {
      mockRedis.get.mockResolvedValue(String(RATE_LIMIT.MAX_LOGIN_ATTEMPTS - 1));

      const result = await service.isLoginRateLimited('test@example.com');

      expect(result).toBe(false);
    });

    it('should return false when no attempts', async () => {
      mockRedis.get.mockResolvedValue(null);

      const result = await service.isLoginRateLimited('test@example.com');

      expect(result).toBe(false);
    });
  });
});

describe('RedisService - Unavailable Scenario', () => {
  let service: RedisService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RedisService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => {
              // Return undefined URL to simulate no Redis config
              if (key === 'redis.url') return undefined;
              if (key === 'redis.keyPrefix') return 'test:';
              return undefined;
            }),
          },
        },
      ],
    }).compile();

    service = module.get<RedisService>(RedisService);
    await service.onModuleInit();
  });

  afterEach(async () => {
    await service.onModuleDestroy();
  });

  describe('storeEmailVerificationToken', () => {
    it('should throw error when Redis is unavailable (fail-fast)', async () => {
      await expect(service.storeEmailVerificationToken('token', 'user')).rejects.toThrow(
        'Email verification service unavailable'
      );
    });
  });

  describe('getEmailVerificationToken', () => {
    it('should return null when Redis is unavailable', async () => {
      const result = await service.getEmailVerificationToken('token');
      expect(result).toBeNull();
    });
  });

  describe('isConnected', () => {
    it('should return false when Redis is not configured', () => {
      expect(service.isConnected()).toBe(false);
    });
  });

  // Rate limiting unavailable tests (H1 - Security Fix)
  describe('getLoginAttempts - Redis Unavailable', () => {
    it('should throw error when Redis is unavailable (fail-safe)', async () => {
      await expect(service.getLoginAttempts('test@example.com')).rejects.toThrow(
        'Authentication service temporarily unavailable'
      );
    });
  });

  describe('getLoginAttemptsRemainingTTL - Redis Unavailable', () => {
    it('should throw error when Redis is unavailable', async () => {
      await expect(service.getLoginAttemptsRemainingTTL('test@example.com')).rejects.toThrow(
        'Authentication service temporarily unavailable'
      );
    });
  });

  describe('incrementLoginAttempts - Redis Unavailable', () => {
    it('should return 0 when Redis is unavailable (degraded mode)', async () => {
      const result = await service.incrementLoginAttempts('test@example.com');
      expect(result).toBe(0);
    });
  });

  // Token Consumption - Unavailable (H1 fix - fail-safe)
  describe('consumeTokenIfNotConsumed - Redis Unavailable', () => {
    it('should throw error when Redis is unavailable (fail-safe)', async () => {
      await expect(service.consumeTokenIfNotConsumed('token-hash')).rejects.toThrow(
        'Token validation service unavailable'
      );
    });
  });

  describe('markTokenConsumed - Redis Unavailable', () => {
    it('should throw error when Redis is unavailable (fail-safe)', async () => {
      await expect(service.markTokenConsumed('token-hash')).rejects.toThrow(
        'Token validation service unavailable'
      );
    });
  });

  // ============================================================================
  // Password Reset Token Methods - Unavailable (Story 2.5 - fail-safe)
  // ============================================================================

  describe('storePasswordResetToken - Redis Unavailable', () => {
    it('should throw error when Redis is unavailable (fail-safe)', async () => {
      await expect(service.storePasswordResetToken('reset-token', 'user-123')).rejects.toThrow(
        'Password reset service unavailable'
      );
    });
  });

  describe('getPasswordResetToken - Redis Unavailable', () => {
    it('should throw error when Redis is unavailable (fail-safe)', async () => {
      await expect(service.getPasswordResetToken('reset-token')).rejects.toThrow(
        'Password reset service unavailable'
      );
    });
  });

  describe('deletePasswordResetToken - Redis Unavailable', () => {
    it('should throw error when Redis is unavailable (fail-safe)', async () => {
      await expect(service.deletePasswordResetToken('reset-token')).rejects.toThrow(
        'Password reset service unavailable'
      );
    });
  });

  describe('isTokenConsumed - Redis Unavailable', () => {
    it('should throw error when Redis is unavailable (fail-safe)', async () => {
      await expect(service.isTokenConsumed('token-hash')).rejects.toThrow(
        'Token validation service unavailable'
      );
    });
  });
});
