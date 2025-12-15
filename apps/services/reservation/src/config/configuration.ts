import { z } from 'zod';

/**
 * Environment configuration schema using Zod for validation
 * Validates all required environment variables at startup
 */
const envSchema = z.object({
  // Server Configuration
  PORT: z.string().default('3005').transform(Number),
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),

  // Database Configuration
  DATABASE_URL: z.string().url().optional(),

  // Redis Configuration
  REDIS_URL: z.string().optional().default('redis://localhost:6379'),
  REDIS_HOST: z.string().default('localhost'),
  REDIS_PORT: z.string().default('6379').transform(Number),
  REDIS_PASSWORD: z.string().optional().default(''),

  // Kafka Configuration
  KAFKA_BROKERS: z.string().default('localhost:9092'),
  KAFKA_CLIENT_ID: z.string().default('reservation-service'),

  // Rate Limiting
  THROTTLE_TTL: z.string().default('60000').transform(Number),
  THROTTLE_LIMIT_READ: z.string().default('60').transform(Number),
  THROTTLE_LIMIT_WRITE: z.string().default('30').transform(Number),

  // JWT (for auth validation)
  JWT_SECRET: z.string().optional().default('development-secret'),

  // Logging
  LOG_LEVEL: z
    .enum(['error', 'warn', 'log', 'debug', 'verbose'])
    .default('log'),

  // CORS
  CORS_ORIGINS: z.string().default('http://localhost:3000'),

  // Reservation Settings
  DEFAULT_RESERVATION_DURATION_MINUTES: z.string().default('90').transform(Number),
});

export type EnvConfig = z.infer<typeof envSchema>;

let validatedEnv: EnvConfig | null = null;

/**
 * Validates environment variables against the schema
 * @throws Error if validation fails
 */
export function validateEnv(): EnvConfig {
  if (validatedEnv) {
    return validatedEnv;
  }

  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    const errors = result.error.errors
      .map((err) => `  - ${err.path.join('.')}: ${err.message}`)
      .join('\n');
    throw new Error(`Environment validation failed:\n${errors}`);
  }

  validatedEnv = result.data;
  return validatedEnv;
}

/**
 * Configuration factory for NestJS ConfigModule
 * Returns validated environment configuration
 */
export default () => {
  const env = validateEnv();

  return {
    port: env.PORT,
    nodeEnv: env.NODE_ENV,
    database: {
      url: env.DATABASE_URL,
    },
    redis: {
      url: env.REDIS_URL,
      host: env.REDIS_HOST,
      port: env.REDIS_PORT,
      password: env.REDIS_PASSWORD,
    },
    kafka: {
      brokers: env.KAFKA_BROKERS.split(',').map((b) => b.trim()),
      clientId: env.KAFKA_CLIENT_ID,
    },
    throttle: {
      ttl: env.THROTTLE_TTL,
      limitRead: env.THROTTLE_LIMIT_READ,
      limitWrite: env.THROTTLE_LIMIT_WRITE,
    },
    jwt: {
      secret: env.JWT_SECRET,
    },
    logging: {
      level: env.LOG_LEVEL,
    },
    cors: {
      origins: env.CORS_ORIGINS.split(',').map((origin) => origin.trim()),
    },
    reservation: {
      defaultDurationMinutes: env.DEFAULT_RESERVATION_DURATION_MINUTES,
    },
  };
};
