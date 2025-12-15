import { Test, TestingModule } from '@nestjs/testing';
import { ConfigModule, ConfigService } from '@nestjs/config';
import {
  UserPreferencesService,
  NotificationPreferences,
  DEFAULT_NOTIFICATION_PREFERENCES,
} from '../user-preferences.service';
import { RedisService } from '../../redis/redis.service';

/**
 * Integration tests for User Preferences (Story 5.6)
 * Tests the full flow with Redis caching
 */
describe('User Preferences Integration', () => {
  let service: UserPreferencesService;
  let redisService: RedisService;
  let mockFetch: jest.Mock;

  const mockUserId = '123e4567-e89b-12d3-a456-426614174000';
  const cacheKey = `user:prefs:notifications:${mockUserId}`;

  beforeAll(async () => {
    // Mock fetch globally
    mockFetch = jest.fn();
    global.fetch = mockFetch;
  });

  beforeEach(async () => {
    jest.clearAllMocks();

    // Create a mock Redis service that simulates Redis behavior
    const mockCache = new Map<string, unknown>();
    const mockRedisService = {
      getJson: jest.fn(async (key: string) => mockCache.get(key) || null),
      setJson: jest.fn(async (key: string, value: unknown, _ttl?: number) => {
        mockCache.set(key, value);
      }),
      del: jest.fn(async (key: string) => {
        mockCache.delete(key);
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          load: [
            () => ({
              auth: {
                serviceUrl: 'http://localhost:3001',
                preferencesCacheTtl: 300,
              },
            }),
          ],
        }),
      ],
      providers: [
        UserPreferencesService,
        { provide: RedisService, useValue: mockRedisService },
      ],
    }).compile();

    service = module.get<UserPreferencesService>(UserPreferencesService);
    redisService = module.get<RedisService>(RedisService);
  });

  describe('Preferences Caching Flow - AC2', () => {
    it('should cache preferences after fetching from Auth Service', async () => {
      const userPrefs: NotificationPreferences = {
        email: false,
        sms: true,
        push: true,
      };

      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          preferences: {
            notifications: userPrefs,
          },
        }),
      });

      // First call - should fetch from Auth Service
      const result1 = await service.getNotificationPreferences(mockUserId);

      expect(result1).toEqual(userPrefs);
      expect(mockFetch).toHaveBeenCalledTimes(1);
      expect(redisService.setJson).toHaveBeenCalledWith(
        cacheKey,
        userPrefs,
        300,
      );

      // Second call - should use cache
      const result2 = await service.getNotificationPreferences(mockUserId);

      expect(result2).toEqual(userPrefs);
      expect(mockFetch).toHaveBeenCalledTimes(1); // Still only 1 call
    });

    it('should invalidate cache when preferences are updated', async () => {
      const userPrefs: NotificationPreferences = {
        email: true,
        sms: false,
        push: true,
      };

      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          preferences: {
            notifications: userPrefs,
          },
        }),
      });

      // Fetch and cache
      await service.getNotificationPreferences(mockUserId);
      expect(mockFetch).toHaveBeenCalledTimes(1);

      // Invalidate cache
      await service.invalidateCache(mockUserId);
      expect(redisService.del).toHaveBeenCalledWith(cacheKey);

      // Next fetch should call Auth Service again
      await service.getNotificationPreferences(mockUserId);
      expect(mockFetch).toHaveBeenCalledTimes(2);
    });
  });

  describe('Guest User Handling - AC4', () => {
    it('should return null for guest users (undefined userId)', async () => {
      const result = await service.getNotificationPreferences(undefined);

      expect(result).toBeNull();
      expect(redisService.getJson).not.toHaveBeenCalled();
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('should return null for guest users (null userId)', async () => {
      const result = await service.getNotificationPreferences(null);

      expect(result).toBeNull();
      expect(redisService.getJson).not.toHaveBeenCalled();
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('should allow all channels for guest users via convenience methods', async () => {
      const emailEnabled = await service.isEmailEnabled(undefined);
      const smsEnabled = await service.isSmsEnabled(undefined);

      expect(emailEnabled).toBe(true);
      expect(smsEnabled).toBe(true);
    });
  });

  describe('Fallback Behavior - AC3', () => {
    it('should return defaults when Auth Service is unavailable', async () => {
      mockFetch.mockRejectedValue(new Error('ECONNREFUSED'));

      const result = await service.getNotificationPreferences(mockUserId);

      expect(result).toEqual(DEFAULT_NOTIFICATION_PREFERENCES);
    });

    it('should return defaults when Auth Service returns 404', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 404,
      });

      const result = await service.getNotificationPreferences(mockUserId);

      expect(result).toEqual(DEFAULT_NOTIFICATION_PREFERENCES);
    });

    it('should return defaults when user has no preferences set', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          preferences: {
            cuisine: ['Italian'],
            // No notifications preference
          },
        }),
      });

      const result = await service.getNotificationPreferences(mockUserId);

      expect(result).toEqual(DEFAULT_NOTIFICATION_PREFERENCES);
    });

    it('should merge partial preferences with defaults', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          preferences: {
            notifications: {
              email: false,
              // sms and push not set
            },
          },
        }),
      });

      const result = await service.getNotificationPreferences(mockUserId);

      expect(result).toEqual({
        email: false,
        sms: DEFAULT_NOTIFICATION_PREFERENCES.sms,
        push: DEFAULT_NOTIFICATION_PREFERENCES.push,
      });
    });
  });

  describe('Convenience Methods Integration', () => {
    it('should correctly check email enabled status', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          preferences: {
            notifications: { email: false, sms: true, push: true },
          },
        }),
      });

      const isEnabled = await service.isEmailEnabled(mockUserId);

      expect(isEnabled).toBe(false);
    });

    it('should correctly check SMS enabled status', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          preferences: {
            notifications: { email: true, sms: true, push: false },
          },
        }),
      });

      const isEnabled = await service.isSmsEnabled(mockUserId);

      expect(isEnabled).toBe(true);
    });
  });
});
