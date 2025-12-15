import { z } from 'zod';

/**
 * Environment validation schema for Auth Service
 * Validates all required environment variables at startup
 */
const envSchema = z.object({
  // Server
  NODE_ENV: z.enum(['development', 'production', 'test', 'staging']).default('development'),
  PORT: z.coerce.number().min(1).max(65535).default(3001),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),

  // JWT - Required in production, has dev defaults otherwise
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRY: z
    .string()
    .regex(/^\d+[smhd]$/, 'JWT_EXPIRY must be a duration like 15m, 1h, 7d')
    .default('15m'),
  JWT_REFRESH_EXPIRY: z
    .string()
    .regex(/^\d+[smhd]$/, 'JWT_REFRESH_EXPIRY must be a duration like 15m, 1h, 7d')
    .default('7d'),

  // CORS
  CORS_ORIGINS: z.string().default('http://localhost:3000'),

  // Database
  DATABASE_URL: z
    .string()
    .url('DATABASE_URL must be a valid URL')
    .refine((url) => url.startsWith('postgresql://') || url.startsWith('postgres://'), {
      message: 'DATABASE_URL must be a PostgreSQL connection string',
    }),

  // Redis
  REDIS_URL: z
    .string()
    .url('REDIS_URL must be a valid URL')
    .refine((url) => url.startsWith('redis://') || url.startsWith('rediss://'), {
      message: 'REDIS_URL must be a Redis connection string',
    }),
  REDIS_KEY_PREFIX: z
    .string()
    .min(1)
    .regex(/^[a-z]+:$/, 'REDIS_KEY_PREFIX must be lowercase letters followed by colon')
    .default('dev:'),

  // Kafka
  KAFKA_BROKERS: z.string().default('localhost:9092'),
  KAFKA_CLIENT_ID: z.string().default('auth-service'),

  // Frontend (for password reset links)
  FRONTEND_URL: z.string().url('FRONTEND_URL must be a valid URL').default('http://localhost:3000'),
});

type EnvConfig = z.infer<typeof envSchema>;

/**
 * Validate environment variables and return typed configuration
 * Throws descriptive error if validation fails
 */
function validateEnv(): EnvConfig {
  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    const errorMessages = result.error.errors
      .map((err) => `  - ${err.path.join('.') || 'unknown'}: ${err.message}`)
      .join('\n');

    throw new Error(
      `Auth Service environment validation failed:\n${errorMessages}\n\n` +
        `Please check your .env file and ensure all required variables are set correctly.`
    );
  }

  return result.data;
}

// Validate on module load - fail fast if env is invalid
const env = validateEnv();

export default () => ({
  // Server
  port: env.PORT,
  nodeEnv: env.NODE_ENV,
  logLevel: env.LOG_LEVEL,

  // JWT
  jwt: {
    secret: env.JWT_SECRET,
    expiry: env.JWT_EXPIRY,
    refreshExpiry: env.JWT_REFRESH_EXPIRY,
  },

  // CORS
  cors: {
    origins: env.CORS_ORIGINS,
  },

  // Database
  database: {
    url: env.DATABASE_URL,
  },

  // Redis
  redis: {
    url: env.REDIS_URL,
    keyPrefix: env.REDIS_KEY_PREFIX,
  },

  // Kafka
  kafka: {
    brokers: env.KAFKA_BROKERS.split(','),
    clientId: env.KAFKA_CLIENT_ID,
  },

  // Frontend
  frontendUrl: env.FRONTEND_URL,
});
