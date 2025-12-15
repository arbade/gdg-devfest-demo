/**
 * Database schema exports for the restaurant reservation platform
 * @module @repo/db-schema
 *
 * This package contains:
 * - Prisma schema definition
 * - Generated Prisma client
 * - Database migrations
 * - Seed scripts
 */

import { PrismaClient } from '@prisma/client';

export const DB_SCHEMA_VERSION = '0.1.0';

// Export Prisma Client and types
export { PrismaClient } from '@prisma/client';
export type { User, RefreshToken, Prisma } from '@prisma/client';

// Singleton pattern for Prisma Client to prevent multiple instances in development
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

export default prisma;
