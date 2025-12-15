import { z } from 'zod';

/**
 * Environment configuration schema using Zod for validation
 * Validates all required environment variables at startup
 */
const envSchema = z.object({
  // Server Configuration
  PORT: z.string().default('3006').transform(Number),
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
  KAFKA_CLIENT_ID: z.string().default('notification-service'),
  KAFKA_GROUP_ID: z.string().default('notification-service-group'),

  // Rate Limiting
  THROTTLE_TTL: z.string().default('60000').transform(Number),
  THROTTLE_LIMIT_READ: z.string().default('60').transform(Number),
  THROTTLE_LIMIT_WRITE: z.string().default('30').transform(Number),

  // Logging
  LOG_LEVEL: z
    .enum(['error', 'warn', 'log', 'debug', 'verbose'])
    .default('log'),

  // CORS
  CORS_ORIGINS: z.string().default('http://localhost:3000'),

  // Email (SendGrid) Configuration - AC4
  SENDGRID_API_KEY: z.string().optional(),
  EMAIL_FROM_ADDRESS: z.string().email().optional().default('reservations@example.com'),
  EMAIL_FROM_NAME: z.string().optional().default('Restaurant Reservations'),
  EMAIL_REPLY_TO: z.string().email().optional(),

  // Application URLs
  APP_BASE_URL: z.string().url().optional().default('http://localhost:3000'),
  UNSUBSCRIBE_URL: z.string().optional(),
  COMPANY_ADDRESS: z.string().optional().default('123 Main St, City, State 12345'),

  // SMS (Twilio) Configuration - AC3
  TWILIO_ACCOUNT_SID: z.string().optional(),
  TWILIO_AUTH_TOKEN: z.string().optional(),
  TWILIO_FROM_NUMBER: z.string().optional(),

  // Auth Service Configuration (Story 5.6)
  AUTH_SERVICE_URL: z.string().url().optional().default('http://localhost:3001'),
  USER_PREFERENCES_CACHE_TTL: z.string().default('300').transform(Number),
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
      groupId: env.KAFKA_GROUP_ID,
    },
    throttle: {
      ttl: env.THROTTLE_TTL,
      limitRead: env.THROTTLE_LIMIT_READ,
      limitWrite: env.THROTTLE_LIMIT_WRITE,
    },
    logging: {
      level: env.LOG_LEVEL,
    },
    cors: {
      origins: env.CORS_ORIGINS.split(',').map((origin) => origin.trim()),
    },
    email: {
      sendgridApiKey: env.SENDGRID_API_KEY,
      fromAddress: env.EMAIL_FROM_ADDRESS,
      fromName: env.EMAIL_FROM_NAME,
      replyTo: env.EMAIL_REPLY_TO || env.EMAIL_FROM_ADDRESS,
    },
    app: {
      baseUrl: env.APP_BASE_URL,
      unsubscribeUrl: env.UNSUBSCRIBE_URL || `${env.APP_BASE_URL}/unsubscribe`,
      companyAddress: env.COMPANY_ADDRESS,
    },
    sms: {
      twilioAccountSid: env.TWILIO_ACCOUNT_SID,
      twilioAuthToken: env.TWILIO_AUTH_TOKEN,
      twilioFromNumber: env.TWILIO_FROM_NUMBER,
    },
    auth: {
      serviceUrl: env.AUTH_SERVICE_URL,
      preferencesCacheTtl: env.USER_PREFERENCES_CACHE_TTL,
    },
  };
};
