import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import {
  UserPreferencesService,
  NotificationPreferences,
  DEFAULT_NOTIFICATION_PREFERENCES,
} from '../user-preferences.service';
import { RedisService } from '../../redis/redis.service';

/**
 * Unit tests for UserPreferencesService
 * Story 5.6: User Notification Preferences
 */
describe('UserPreferencesService', () => {
  let service: UserPreferencesService;
  let redisService: jest.Mocked<RedisService>;
  let configService: jest.Mocked<ConfigService>;

  // Mock fetch globally
  const mockFetch = jest.fn();
  global.fetch = mockFetch;

  const mockUserId = '123e4567-e89b-12d3-a456-426614174000';

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserPreferencesService,
        {
          provide: RedisService,
          useValue: {
            getJson: jest.fn(),
            setJson: jest.fn(),
            del: jest.fn(),
          },
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, defaultValue?: unknown) => {
              if (key === 'auth.serviceUrl') return 'http://localhost:3001';
              if (key === 'auth.preferencesCacheTtl') return 300;
              return defaultValue;
            }),
          },
        },
      ],
    }).compile();

    service = module.get<UserPreferencesService>(UserPreferencesService);
    redisService = module.get(RedisService);
    configService = module.get(ConfigService);
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  describe('getNotificationPreferences', () => {
    it('should return null for guest users (undefined userId) - AC4', async () => {
      const result = await service.getNotificationPreferences(undefined);
      expect(result).toBeNull();
      expect(redisService.getJson).not.toHaveBeenCalled();
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('should return null for guest users (null userId) - AC4', async () => {
      const result = await service.getNotificationPreferences(null);
      expect(result).toBeNull();
      expect(redisService.getJson).not.toHaveBeenCalled();
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('should return cached preferences if available', async () => {
      const cachedPrefs: NotificationPreferences = {
        email: false,
        sms: true,
        push: false,
      };
      redisService.getJson.mockResolvedValue(cachedPrefs);

      const result = await service.getNotificationPreferences(mockUserId);

      expect(result).toEqual(cachedPrefs);
      expect(redisService.getJson).toHaveBeenCalledWith(
        `user:prefs:notifications:${mockUserId}`,
      );
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('should fetch from Auth Service if not cached', async () => {
      redisService.getJson.mockResolvedValue(null);

      const authServiceResponse = {
        preferences: {
          notifications: {
            email: true,
            sms: true,
            push: false,
          },
        },
      };

      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => authServiceResponse,
      });

      const result = await service.getNotificationPreferences(mockUserId);

      expect(result).toEqual({
        email: true,
        sms: true,
        push: false,
      });
      expect(mockFetch).toHaveBeenCalledWith(
        `http://localhost:3001/api/v1/users/${mockUserId}`,
        expect.objectContaining({
          method: 'GET',
        }),
      );
      expect(redisService.setJson).toHaveBeenCalledWith(
        `user:prefs:notifications:${mockUserId}`,
        { email: true, sms: true, push: false },
        300,
      );
    });

    it('should return defaults if Auth Service returns 404 (user deleted)', async () => {
      redisService.getJson.mockResolvedValue(null);
      mockFetch.mockResolvedValue({
        ok: false,
        status: 404,
      });

      const result = await service.getNotificationPreferences(mockUserId);

      expect(result).toEqual(DEFAULT_NOTIFICATION_PREFERENCES);
    });

    it('should return defaults if Auth Service is unavailable', async () => {
      redisService.getJson.mockResolvedValue(null);
      mockFetch.mockRejectedValue(new Error('Connection refused'));

      const result = await service.getNotificationPreferences(mockUserId);

      expect(result).toEqual(DEFAULT_NOTIFICATION_PREFERENCES);
    });

    it('should return defaults if Auth Service request times out - M2', async () => {
      redisService.getJson.mockResolvedValue(null);
      const timeoutError = new Error('Request timed out');
      timeoutError.name = 'TimeoutError';
      mockFetch.mockRejectedValue(timeoutError);

      const result = await service.getNotificationPreferences(mockUserId);

      expect(result).toEqual(DEFAULT_NOTIFICATION_PREFERENCES);
    });

    it('should return defaults if Auth Service returns non-JSON response - H3', async () => {
      redisService.getJson.mockResolvedValue(null);
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => {
          throw new SyntaxError('Unexpected token < in JSON');
        },
      });

      const result = await service.getNotificationPreferences(mockUserId);

      expect(result).toEqual(DEFAULT_NOTIFICATION_PREFERENCES);
    });

    it('should return defaults for invalid userId format', async () => {
      const result = await service.getNotificationPreferences('invalid-uuid');

      expect(result).toEqual(DEFAULT_NOTIFICATION_PREFERENCES);
      expect(redisService.getJson).not.toHaveBeenCalled();
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('should merge with defaults if user has partial preferences', async () => {
      redisService.getJson.mockResolvedValue(null);

      // User only has email preference set
      const authServiceResponse = {
        preferences: {
          notifications: {
            email: false,
            // sms and push not set
          },
        },
      };

      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => authServiceResponse,
      });

      const result = await service.getNotificationPreferences(mockUserId);

      expect(result).toEqual({
        email: false,
        sms: DEFAULT_NOTIFICATION_PREFERENCES.sms,
        push: DEFAULT_NOTIFICATION_PREFERENCES.push,
      });
    });

    it('should return defaults if user has no preferences set - AC3', async () => {
      redisService.getJson.mockResolvedValue(null);

      const authServiceResponse = {
        preferences: {
          cuisine: ['Italian'],
          // No notifications preference
        },
      };

      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => authServiceResponse,
      });

      const result = await service.getNotificationPreferences(mockUserId);

      expect(result).toEqual(DEFAULT_NOTIFICATION_PREFERENCES);
    });
  });

  describe('isEmailEnabled', () => {
    it('should return true for guest users - AC4', async () => {
      const result = await service.isEmailEnabled(undefined);
      expect(result).toBe(true);
    });

    it('should return preference value for registered users', async () => {
      redisService.getJson.mockResolvedValue({
        email: false,
        sms: true,
        push: true,
      });

      const result = await service.isEmailEnabled(mockUserId);
      expect(result).toBe(false);
    });
  });

  describe('isSmsEnabled', () => {
    it('should return true for guest users - AC4', async () => {
      const result = await service.isSmsEnabled(undefined);
      expect(result).toBe(true);
    });

    it('should return preference value for registered users', async () => {
      redisService.getJson.mockResolvedValue({
        email: true,
        sms: false,
        push: true,
      });

      const result = await service.isSmsEnabled(mockUserId);
      expect(result).toBe(false);
    });
  });

  describe('invalidateCache', () => {
    it('should delete cached preferences for user', async () => {
      await service.invalidateCache(mockUserId);

      expect(redisService.del).toHaveBeenCalledWith(
        `user:prefs:notifications:${mockUserId}`,
      );
    });
  });

  describe('DEFAULT_NOTIFICATION_PREFERENCES - AC3', () => {
    it('should have email enabled by default', () => {
      expect(DEFAULT_NOTIFICATION_PREFERENCES.email).toBe(true);
    });

    it('should have SMS disabled by default', () => {
      expect(DEFAULT_NOTIFICATION_PREFERENCES.sms).toBe(false);
    });

    it('should have push enabled by default', () => {
      expect(DEFAULT_NOTIFICATION_PREFERENCES.push).toBe(true);
    });
  });
});
