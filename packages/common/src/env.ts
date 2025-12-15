/**
 * Environment validation utilities using Zod
 * @module @repo/common/env
 */

import { z } from 'zod';

// =============================================================================
// Base Environment Schema
// =============================================================================

/**
 * Node environment values
 */
export const nodeEnvSchema = z.enum(['development', 'production', 'test', 'staging']);
export type NodeEnv = z.infer<typeof nodeEnvSchema>;

/**
 * Log level values
 */
export const logLevelSchema = z.enum(['debug', 'info', 'warn', 'error']);
export type LogLevel = z.infer<typeof logLevelSchema>;

/**
 * Base environment schema shared across all services
 */
export const baseEnvSchema = z.object({
  NODE_ENV: nodeEnvSchema.default('development'),
  LOG_LEVEL: logLevelSchema.default('info'),
});

// =============================================================================
// Database Environment Schema
// =============================================================================

/**
 * Database configuration schema
 */
export const databaseEnvSchema = z.object({
  DATABASE_URL: z
    .string()
    .url('DATABASE_URL must be a valid URL')
    .refine((url) => url.startsWith('postgresql://') || url.startsWith('postgres://'), {
      message: 'DATABASE_URL must be a PostgreSQL connection string',
    }),
});

// =============================================================================
// Redis Environment Schema
// =============================================================================

/**
 * Redis configuration schema
 */
export const redisEnvSchema = z.object({
  REDIS_URL: z
    .string()
    .url('REDIS_URL must be a valid URL')
    .refine((url) => url.startsWith('redis://') || url.startsWith('rediss://'), {
      message: 'REDIS_URL must be a Redis connection string',
    }),
  REDIS_KEY_PREFIX: z
    .string()
    .min(1, 'REDIS_KEY_PREFIX is required')
    .regex(/^[a-z]+:$/, 'REDIS_KEY_PREFIX must be lowercase letters followed by colon (e.g., dev:)'),
});

// =============================================================================
// JWT Environment Schema
// =============================================================================

/**
 * JWT configuration schema
 */
export const jwtEnvSchema = z.object({
  JWT_SECRET: z
    .string()
    .min(32, 'JWT_SECRET must be at least 32 characters for security'),
  JWT_EXPIRY: z
    .string()
    .regex(/^\d+[smhd]$/, 'JWT_EXPIRY must be a duration like 15m, 1h, 7d')
    .default('15m'),
  JWT_REFRESH_EXPIRY: z
    .string()
    .regex(/^\d+[smhd]$/, 'JWT_REFRESH_EXPIRY must be a duration like 15m, 1h, 7d')
    .default('7d'),
});

// =============================================================================
// Server Environment Schema
// =============================================================================

/**
 * Server configuration schema
 */
export const serverEnvSchema = z.object({
  PORT: z.coerce.number().min(1).max(65535).default(3000),
  CORS_ORIGINS: z
    .string()
    .transform((val) => val.split(',').map((s) => s.trim()))
    .default('http://localhost:3000'),
});

// =============================================================================
// Kafka Environment Schema
// =============================================================================

/**
 * Kafka configuration schema
 */
export const kafkaEnvSchema = z.object({
  KAFKA_BROKERS: z.string().default('localhost:9092'),
  KAFKA_CLIENT_ID: z.string().optional(),
});

// =============================================================================
// Service-Specific Schemas
// =============================================================================

/**
 * Auth service complete environment schema
 */
export const authServiceEnvSchema = baseEnvSchema
  .merge(serverEnvSchema)
  .merge(databaseEnvSchema)
  .merge(redisEnvSchema)
  .merge(jwtEnvSchema)
  .merge(kafkaEnvSchema);

export type AuthServiceEnv = z.infer<typeof authServiceEnvSchema>;

/**
 * Web app environment schema (Next.js)
 */
export const webAppEnvSchema = z.object({
  NEXT_PUBLIC_APP_NAME: z.string().default('Restaurant Reservation'),
  NEXT_PUBLIC_APP_VERSION: z.string().default('0.1.0'),
  NEXT_PUBLIC_API_URL: z.string().url('NEXT_PUBLIC_API_URL must be a valid URL'),
  NEXT_PUBLIC_AUTH_URL: z.string().url().optional(),
  NEXT_PUBLIC_ENABLE_ANALYTICS: z
    .string()
    .transform((val) => val === 'true')
    .default('false'),
  NEXT_PUBLIC_ENABLE_DEBUG_MODE: z
    .string()
    .transform((val) => val === 'true')
    .default('false'),
});

export type WebAppEnv = z.infer<typeof webAppEnvSchema>;

// =============================================================================
// Validation Utilities
// =============================================================================

/**
 * Validation result type
 */
export interface EnvValidationResult<T> {
  success: boolean;
  data?: T;
  errors?: Array<{
    path: string;
    message: string;
  }>;
}

/**
 * Validate environment variables against a schema
 * @param schema - Zod schema to validate against
 * @param env - Environment object (defaults to process.env)
 * @returns Validation result with typed data or errors
 */
export function validateEnv<T extends z.ZodTypeAny>(
  schema: T,
  env: Record<string, string | undefined> = process.env
): EnvValidationResult<z.infer<T>> {
  const result = schema.safeParse(env);

  if (result.success) {
    return {
      success: true,
      data: result.data,
    };
  }

  return {
    success: false,
    errors: result.error.errors.map((err) => ({
      path: err.path.join('.'),
      message: err.message,
    })),
  };
}

/**
 * Validate and return environment, throwing on failure
 * @param schema - Zod schema to validate against
 * @param env - Environment object (defaults to process.env)
 * @param serviceName - Name of service for error messages
 * @returns Validated environment data
 * @throws Error with detailed validation failures
 */
export function requireEnv<T extends z.ZodTypeAny>(
  schema: T,
  env: Record<string, string | undefined> = process.env,
  serviceName = 'Service'
): z.infer<T> {
  const result = validateEnv(schema, env);

  if (!result.success) {
    const errorMessages = result.errors!
      .map((e) => `  - ${e.path || 'unknown'}: ${e.message}`)
      .join('\n');

    throw new Error(
      `${serviceName} environment validation failed:\n${errorMessages}\n\n` +
        `Please check your .env file and ensure all required variables are set correctly.`
    );
  }

  return result.data!;
}

/**
 * Create a validated environment getter
 * @param schema - Zod schema for the environment
 * @param serviceName - Name of service for error messages
 * @returns Function that returns validated environment
 */
export function createEnvGetter<T extends z.ZodTypeAny>(
  schema: T,
  serviceName = 'Service'
): () => z.infer<T> {
  let cachedEnv: z.infer<T> | null = null;

  return (): z.infer<T> => {
    if (cachedEnv === null) {
      cachedEnv = requireEnv(schema, process.env, serviceName);
    }
    return cachedEnv;
  };
}

/**
 * Check if a specific environment variable is set
 */
export function hasEnvVar(name: string): boolean {
  return process.env[name] !== undefined && process.env[name] !== '';
}

/**
 * Get environment variable with optional default
 */
export function getEnvVar(name: string, defaultValue?: string): string | undefined {
  const value = process.env[name];
  if (value === undefined || value === '') {
    return defaultValue;
  }
  return value;
}

/**
 * Get required environment variable, throw if missing
 */
export function requireEnvVar(name: string): string {
  const value = process.env[name];
  if (value === undefined || value === '') {
    throw new Error(`Required environment variable ${name} is not set`);
  }
  return value;
}
