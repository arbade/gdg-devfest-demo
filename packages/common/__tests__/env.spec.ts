import { z } from 'zod';

import {
  nodeEnvSchema,
  logLevelSchema,
  baseEnvSchema,
  databaseEnvSchema,
  redisEnvSchema,
  jwtEnvSchema,
  serverEnvSchema,
  kafkaEnvSchema,
  authServiceEnvSchema,
  webAppEnvSchema,
  validateEnv,
  requireEnv,
  createEnvGetter,
  hasEnvVar,
  getEnvVar,
  requireEnvVar,
} from '../src/env';

describe('@repo/common environment validation', () => {
  // Store original env
  const originalEnv = process.env;

  beforeEach(() => {
    // Reset process.env before each test
    jest.resetModules();
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  describe('nodeEnvSchema', () => {
    it('accepts valid NODE_ENV values', () => {
      expect(nodeEnvSchema.parse('development')).toBe('development');
      expect(nodeEnvSchema.parse('production')).toBe('production');
      expect(nodeEnvSchema.parse('test')).toBe('test');
      expect(nodeEnvSchema.parse('staging')).toBe('staging');
    });

    it('rejects invalid NODE_ENV values', () => {
      expect(() => nodeEnvSchema.parse('invalid')).toThrow();
    });
  });

  describe('logLevelSchema', () => {
    it('accepts valid log levels', () => {
      expect(logLevelSchema.parse('debug')).toBe('debug');
      expect(logLevelSchema.parse('info')).toBe('info');
      expect(logLevelSchema.parse('warn')).toBe('warn');
      expect(logLevelSchema.parse('error')).toBe('error');
    });

    it('rejects invalid log levels', () => {
      expect(() => logLevelSchema.parse('verbose')).toThrow();
    });
  });

  describe('baseEnvSchema', () => {
    it('applies defaults when values are missing', () => {
      const result = baseEnvSchema.parse({});
      expect(result.NODE_ENV).toBe('development');
      expect(result.LOG_LEVEL).toBe('info');
    });

    it('uses provided values over defaults', () => {
      const result = baseEnvSchema.parse({
        NODE_ENV: 'production',
        LOG_LEVEL: 'error',
      });
      expect(result.NODE_ENV).toBe('production');
      expect(result.LOG_LEVEL).toBe('error');
    });
  });

  describe('databaseEnvSchema', () => {
    it('accepts valid PostgreSQL URLs', () => {
      const result = databaseEnvSchema.parse({
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
      });
      expect(result.DATABASE_URL).toBe('postgresql://user:pass@localhost:5432/db');
    });

    it('accepts postgres:// protocol', () => {
      const result = databaseEnvSchema.parse({
        DATABASE_URL: 'postgres://user:pass@localhost:5432/db',
      });
      expect(result.DATABASE_URL).toBe('postgres://user:pass@localhost:5432/db');
    });

    it('rejects non-PostgreSQL URLs', () => {
      expect(() =>
        databaseEnvSchema.parse({
          DATABASE_URL: 'mysql://user:pass@localhost:3306/db',
        }),
      ).toThrow('DATABASE_URL must be a PostgreSQL connection string');
    });

    it('rejects invalid URLs', () => {
      expect(() =>
        databaseEnvSchema.parse({
          DATABASE_URL: 'not-a-url',
        }),
      ).toThrow();
    });
  });

  describe('redisEnvSchema', () => {
    it('accepts valid Redis URLs', () => {
      const result = redisEnvSchema.parse({
        REDIS_URL: 'redis://localhost:6379',
        REDIS_KEY_PREFIX: 'dev:',
      });
      expect(result.REDIS_URL).toBe('redis://localhost:6379');
      expect(result.REDIS_KEY_PREFIX).toBe('dev:');
    });

    it('accepts rediss:// protocol (TLS)', () => {
      const result = redisEnvSchema.parse({
        REDIS_URL: 'rediss://localhost:6379',
        REDIS_KEY_PREFIX: 'prod:',
      });
      expect(result.REDIS_URL).toBe('rediss://localhost:6379');
    });

    it('rejects invalid REDIS_KEY_PREFIX format', () => {
      expect(() =>
        redisEnvSchema.parse({
          REDIS_URL: 'redis://localhost:6379',
          REDIS_KEY_PREFIX: 'invalid',
        }),
      ).toThrow('REDIS_KEY_PREFIX must be lowercase letters followed by colon');
    });

    it('rejects uppercase in REDIS_KEY_PREFIX', () => {
      expect(() =>
        redisEnvSchema.parse({
          REDIS_URL: 'redis://localhost:6379',
          REDIS_KEY_PREFIX: 'Dev:',
        }),
      ).toThrow();
    });
  });

  describe('jwtEnvSchema', () => {
    it('accepts valid JWT configuration', () => {
      const result = jwtEnvSchema.parse({
        JWT_SECRET: 'a'.repeat(32),
      });
      expect(result.JWT_SECRET).toBe('a'.repeat(32));
      expect(result.JWT_EXPIRY).toBe('15m');
      expect(result.JWT_REFRESH_EXPIRY).toBe('7d');
    });

    it('rejects JWT_SECRET shorter than 32 characters', () => {
      expect(() =>
        jwtEnvSchema.parse({
          JWT_SECRET: 'short',
        }),
      ).toThrow('JWT_SECRET must be at least 32 characters');
    });

    it('accepts custom expiry formats', () => {
      const result = jwtEnvSchema.parse({
        JWT_SECRET: 'a'.repeat(32),
        JWT_EXPIRY: '1h',
        JWT_REFRESH_EXPIRY: '30d',
      });
      expect(result.JWT_EXPIRY).toBe('1h');
      expect(result.JWT_REFRESH_EXPIRY).toBe('30d');
    });

    it('rejects invalid expiry format', () => {
      expect(() =>
        jwtEnvSchema.parse({
          JWT_SECRET: 'a'.repeat(32),
          JWT_EXPIRY: '15 minutes',
        }),
      ).toThrow('JWT_EXPIRY must be a duration like 15m, 1h, 7d');
    });
  });

  describe('serverEnvSchema', () => {
    it('applies default port and CORS', () => {
      const result = serverEnvSchema.parse({});
      expect(result.PORT).toBe(3000);
      expect(result.CORS_ORIGINS).toEqual(['http://localhost:3000']);
    });

    it('coerces string PORT to number', () => {
      const result = serverEnvSchema.parse({ PORT: '8080' });
      expect(result.PORT).toBe(8080);
    });

    it('splits CORS_ORIGINS by comma', () => {
      const result = serverEnvSchema.parse({
        CORS_ORIGINS: 'http://localhost:3000, https://app.example.com',
      });
      expect(result.CORS_ORIGINS).toEqual(['http://localhost:3000', 'https://app.example.com']);
    });

    it('rejects invalid port numbers', () => {
      expect(() => serverEnvSchema.parse({ PORT: '70000' })).toThrow();
      expect(() => serverEnvSchema.parse({ PORT: '0' })).toThrow();
    });
  });

  describe('kafkaEnvSchema', () => {
    it('applies defaults', () => {
      const result = kafkaEnvSchema.parse({});
      expect(result.KAFKA_BROKERS).toBe('localhost:9092');
      expect(result.KAFKA_CLIENT_ID).toBeUndefined();
    });

    it('accepts custom values', () => {
      const result = kafkaEnvSchema.parse({
        KAFKA_BROKERS: 'kafka1:9092,kafka2:9092',
        KAFKA_CLIENT_ID: 'my-service',
      });
      expect(result.KAFKA_BROKERS).toBe('kafka1:9092,kafka2:9092');
      expect(result.KAFKA_CLIENT_ID).toBe('my-service');
    });
  });

  describe('authServiceEnvSchema', () => {
    const validAuthEnv = {
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
      REDIS_URL: 'redis://localhost:6379',
      REDIS_KEY_PREFIX: 'dev:',
      JWT_SECRET: 'a'.repeat(32),
    };

    it('validates complete auth service configuration', () => {
      const result = authServiceEnvSchema.parse(validAuthEnv);
      expect(result.NODE_ENV).toBe('development');
      expect(result.PORT).toBe(3000);
      expect(result.DATABASE_URL).toBe(validAuthEnv.DATABASE_URL);
      expect(result.JWT_SECRET).toBe(validAuthEnv.JWT_SECRET);
    });

    it('fails when required fields are missing', () => {
      expect(() => authServiceEnvSchema.parse({})).toThrow();
    });
  });

  describe('webAppEnvSchema', () => {
    it('validates web app configuration', () => {
      const result = webAppEnvSchema.parse({
        NEXT_PUBLIC_API_URL: 'http://localhost:3001',
      });
      expect(result.NEXT_PUBLIC_APP_NAME).toBe('Restaurant Reservation');
      expect(result.NEXT_PUBLIC_API_URL).toBe('http://localhost:3001');
      expect(result.NEXT_PUBLIC_ENABLE_ANALYTICS).toBe(false);
    });

    it('transforms string booleans', () => {
      const result = webAppEnvSchema.parse({
        NEXT_PUBLIC_API_URL: 'http://localhost:3001',
        NEXT_PUBLIC_ENABLE_ANALYTICS: 'true',
        NEXT_PUBLIC_ENABLE_DEBUG_MODE: 'false',
      });
      expect(result.NEXT_PUBLIC_ENABLE_ANALYTICS).toBe(true);
      expect(result.NEXT_PUBLIC_ENABLE_DEBUG_MODE).toBe(false);
    });

    it('fails when API URL is missing', () => {
      expect(() => webAppEnvSchema.parse({})).toThrow();
    });
  });

  describe('validateEnv', () => {
    it('returns success with valid data', () => {
      const result = validateEnv(baseEnvSchema, { NODE_ENV: 'production' });
      expect(result.success).toBe(true);
      expect(result.data?.NODE_ENV).toBe('production');
    });

    it('returns errors for invalid data', () => {
      const result = validateEnv(databaseEnvSchema, { DATABASE_URL: 'invalid' });
      expect(result.success).toBe(false);
      expect(result.errors).toBeDefined();
      expect(result.errors!.length).toBeGreaterThan(0);
    });
  });

  describe('requireEnv', () => {
    it('returns validated data on success', () => {
      const result = requireEnv(baseEnvSchema, {});
      expect(result.NODE_ENV).toBe('development');
    });

    it('throws descriptive error on failure', () => {
      expect(() =>
        requireEnv(databaseEnvSchema, { DATABASE_URL: 'invalid' }, 'Test Service'),
      ).toThrow('Test Service environment validation failed');
    });
  });

  describe('createEnvGetter', () => {
    it('returns a function that caches the result', () => {
      const getter = createEnvGetter(baseEnvSchema, 'Test');
      const result1 = getter();
      const result2 = getter();
      expect(result1).toBe(result2); // Same reference (cached)
    });
  });

  describe('utility functions', () => {
    describe('hasEnvVar', () => {
      it('returns true for set variables', () => {
        process.env.TEST_VAR = 'value';
        expect(hasEnvVar('TEST_VAR')).toBe(true);
      });

      it('returns false for unset variables', () => {
        delete process.env.UNSET_VAR;
        expect(hasEnvVar('UNSET_VAR')).toBe(false);
      });

      it('returns false for empty string', () => {
        process.env.EMPTY_VAR = '';
        expect(hasEnvVar('EMPTY_VAR')).toBe(false);
      });
    });

    describe('getEnvVar', () => {
      it('returns the value when set', () => {
        process.env.TEST_VAR = 'value';
        expect(getEnvVar('TEST_VAR')).toBe('value');
      });

      it('returns default when not set', () => {
        delete process.env.UNSET_VAR;
        expect(getEnvVar('UNSET_VAR', 'default')).toBe('default');
      });

      it('returns undefined when not set and no default', () => {
        delete process.env.UNSET_VAR;
        expect(getEnvVar('UNSET_VAR')).toBeUndefined();
      });
    });

    describe('requireEnvVar', () => {
      it('returns the value when set', () => {
        process.env.TEST_VAR = 'value';
        expect(requireEnvVar('TEST_VAR')).toBe('value');
      });

      it('throws when not set', () => {
        delete process.env.UNSET_VAR;
        expect(() => requireEnvVar('UNSET_VAR')).toThrow(
          'Required environment variable UNSET_VAR is not set',
        );
      });
    });
  });
});
