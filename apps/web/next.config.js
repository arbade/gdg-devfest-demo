const { z } = require('zod');

/**
 * Environment validation schema for Web App
 * Validates NEXT_PUBLIC_* variables at build time
 */
const envSchema = z.object({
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

/**
 * Validate environment variables at build time
 * - Warns about missing variables during build
 * - Strict validation should happen at runtime in app code
 * - Use SKIP_ENV_VALIDATION=true to skip entirely
 */
function validateEnv() {
  // Skip validation entirely if requested
  if (process.env.SKIP_ENV_VALIDATION === 'true') {
    console.log('⚠️  Skipping environment validation (SKIP_ENV_VALIDATION=true)');
    return;
  }

  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    const errorMessages = result.error.errors
      .map((err) => `  - ${err.path.join('.') || 'unknown'}: ${err.message}`)
      .join('\n');

    console.warn(
      `\n⚠️  Web App environment validation warnings:\n${errorMessages}\n\n` +
        `For production, ensure all required variables are set in .env.local\n`,
    );

    // Only fail in CI environments where all vars should be set
    if (process.env.CI === 'true') {
      throw new Error('Environment validation failed in CI - required variables missing');
    }
  } else {
    console.log('✅ Environment variables validated successfully');
  }
}

// Validate on config load
validateEnv();

/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@repo/shared-types', '@repo/common'],
  reactStrictMode: true,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
  },
};

module.exports = nextConfig;
