import { keys, TTL, buildPrefixedKey, getKeyPrefix } from '../src/keys';

describe('Redis Key Utilities', () => {
  describe('TTL constants', () => {
    it('should have correct SESSION TTL (7 days in seconds)', () => {
      expect(TTL.SESSION).toBe(7 * 24 * 60 * 60);
      expect(TTL.SESSION).toBe(604800);
    });

    it('should have correct RATE_LIMIT TTL (1 minute in seconds)', () => {
      expect(TTL.RATE_LIMIT).toBe(60);
    });

    it('should have correct SLOT_LOCK TTL (3 minutes in seconds)', () => {
      expect(TTL.SLOT_LOCK).toBe(3 * 60);
      expect(TTL.SLOT_LOCK).toBe(180);
    });

    it('should have correct RESTAURANT_CACHE TTL (5 minutes in seconds)', () => {
      expect(TTL.RESTAURANT_CACHE).toBe(5 * 60);
      expect(TTL.RESTAURANT_CACHE).toBe(300);
    });

    it('should have correct AVAILABILITY_CACHE TTL (30 seconds)', () => {
      expect(TTL.AVAILABILITY_CACHE).toBe(30);
    });
  });

  describe('keys.session', () => {
    it('should generate correct session key format', () => {
      expect(keys.session('user-123')).toBe('session:user-123');
    });

    it('should handle UUID format', () => {
      const uuid = '550e8400-e29b-41d4-a716-446655440000';
      expect(keys.session(uuid)).toBe(`session:${uuid}`);
    });
  });

  describe('keys.rateLimit', () => {
    it('should generate correct rate limit key format', () => {
      expect(keys.rateLimit('192.168.1.1', '/api/login')).toBe('rate:192.168.1.1:/api/login');
    });

    it('should handle IPv6 addresses', () => {
      const ipv6 = '2001:0db8:85a3:0000:0000:8a2e:0370:7334';
      expect(keys.rateLimit(ipv6, '/api/auth')).toBe(`rate:${ipv6}:/api/auth`);
    });
  });

  describe('keys.slotLock', () => {
    it('should generate correct slot lock key format', () => {
      expect(keys.slotLock('restaurant-1', '2024-01-15T19:00:00Z')).toBe(
        'lock:slot:restaurant-1:2024-01-15T19:00:00Z'
      );
    });

    it('should handle different date formats', () => {
      expect(keys.slotLock('rest-abc', '1705341600000')).toBe('lock:slot:rest-abc:1705341600000');
    });
  });

  describe('keys.restaurantCache', () => {
    it('should generate correct restaurant cache key format', () => {
      expect(keys.restaurantCache('restaurant-456')).toBe('cache:restaurant:restaurant-456');
    });
  });

  describe('keys.availabilityCache', () => {
    it('should generate correct availability cache key format', () => {
      expect(keys.availabilityCache('restaurant-1', '2024-01-15')).toBe(
        'cache:availability:restaurant-1:2024-01-15'
      );
    });
  });

  describe('buildPrefixedKey', () => {
    it('should prepend prefix to key', () => {
      expect(buildPrefixedKey('dev:', 'session:user-1')).toBe('dev:session:user-1');
    });

    it('should handle empty prefix', () => {
      expect(buildPrefixedKey('', 'session:user-1')).toBe('session:user-1');
    });

    it('should work with different environment prefixes', () => {
      expect(buildPrefixedKey('staging:', 'cache:restaurant:1')).toBe('staging:cache:restaurant:1');
      expect(buildPrefixedKey('prod:', 'cache:restaurant:1')).toBe('prod:cache:restaurant:1');
    });
  });

  describe('getKeyPrefix', () => {
    const originalEnv = process.env.REDIS_KEY_PREFIX;

    afterEach(() => {
      if (originalEnv !== undefined) {
        process.env.REDIS_KEY_PREFIX = originalEnv;
      } else {
        delete process.env.REDIS_KEY_PREFIX;
      }
    });

    it('should return environment variable value when set', () => {
      process.env.REDIS_KEY_PREFIX = 'test:';
      expect(getKeyPrefix()).toBe('test:');
    });

    it('should return empty string when not set', () => {
      delete process.env.REDIS_KEY_PREFIX;
      expect(getKeyPrefix()).toBe('');
    });
  });
});
