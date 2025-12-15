# Auth Service Dockerfile
# Build from monorepo root: docker build -f apps/services/auth/Dockerfile .

# =============================================================================
# Build stage
# =============================================================================
FROM node:20-alpine AS builder

# Install pnpm
RUN corepack enable && corepack prepare pnpm@8.14.0 --activate

WORKDIR /app

# Copy workspace configuration files first (for caching)
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json ./
COPY tsconfig.json tsconfig.base.json ./

# Copy all package.json files for dependency resolution
COPY apps/services/auth/package.json ./apps/services/auth/
COPY packages/db-schema/package.json ./packages/db-schema/
COPY packages/redis-client/package.json ./packages/redis-client/
COPY packages/shared-types/package.json ./packages/shared-types/
COPY packages/common/package.json ./packages/common/
COPY packages/event-schemas/package.json ./packages/event-schemas/

# Install all dependencies
RUN pnpm install --frozen-lockfile

# Copy source code for packages auth service depends on
COPY packages/db-schema ./packages/db-schema
COPY packages/redis-client ./packages/redis-client
COPY packages/shared-types ./packages/shared-types
COPY packages/common ./packages/common
COPY packages/event-schemas ./packages/event-schemas

# Copy auth service source
COPY apps/services/auth ./apps/services/auth

# Generate Prisma client
RUN pnpm --filter @repo/db-schema run generate

# Build packages first, then auth service
RUN pnpm --filter @repo/shared-types run build
RUN pnpm --filter @repo/common run build
RUN pnpm --filter @repo/db-schema run build
RUN pnpm --filter @repo/redis-client run build
RUN pnpm --filter @repo/auth-service run build

# =============================================================================
# Production stage
# =============================================================================
FROM node:20-alpine AS production

# Install pnpm
RUN corepack enable && corepack prepare pnpm@8.14.0 --activate

WORKDIR /app

# Set production environment
ENV NODE_ENV=production

# Copy workspace configuration
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

# Copy package.json files for production install
COPY --from=builder /app/apps/services/auth/package.json ./apps/services/auth/
COPY --from=builder /app/packages/db-schema/package.json ./packages/db-schema/
COPY --from=builder /app/packages/redis-client/package.json ./packages/redis-client/
COPY --from=builder /app/packages/shared-types/package.json ./packages/shared-types/
COPY --from=builder /app/packages/common/package.json ./packages/common/
COPY --from=builder /app/packages/event-schemas/package.json ./packages/event-schemas/

# Install production dependencies only
RUN pnpm install --prod --frozen-lockfile && pnpm store prune

# Copy built artifacts
COPY --from=builder /app/apps/services/auth/dist ./apps/services/auth/dist
COPY --from=builder /app/packages/db-schema/dist ./packages/db-schema/dist
COPY --from=builder /app/packages/redis-client/dist ./packages/redis-client/dist
COPY --from=builder /app/packages/shared-types/dist ./packages/shared-types/dist
COPY --from=builder /app/packages/common/dist ./packages/common/dist
COPY --from=builder /app/packages/event-schemas/dist ./packages/event-schemas/dist

# Copy Prisma schema and generated client
COPY --from=builder /app/packages/db-schema/prisma ./packages/db-schema/prisma
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma ./node_modules/@prisma

# Create non-root user for security
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nestjs -u 1001 && \
    chown -R nestjs:nodejs /app

USER nestjs

WORKDIR /app/apps/services/auth

# Expose the application port
EXPOSE 3001

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3001/health || exit 1

# Start the application
CMD ["node", "dist/main"]
