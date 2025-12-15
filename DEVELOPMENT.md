# Development Guide

## Local Development Environment

This guide explains how to set up and run the complete development environment.

## Prerequisites

- **Node.js** >= 20.0.0
- **pnpm** >= 8.14.0
- **Docker** & **Docker Compose** (v2)

## Quick Start

```bash
# 1. Install dependencies
pnpm install

# 2. Copy environment files
cp .env.example .env
cp apps/services/auth/.env.example apps/services/auth/.env
cp apps/web/.env.example apps/web/.env.local

# 3. Start infrastructure services
docker compose up -d

# 4. Wait for services to be healthy
docker compose ps

# 5. Run database migrations
pnpm --filter @repo/db-schema migrate:dev

# 6. Start the auth service
pnpm --filter @repo/auth-service dev
```

> **Note:** See [Configuration Guide](docs/CONFIGURATION.md) for all environment variables and their descriptions.

## Environment Configuration

### Required Environment Files

| Location | File | Purpose |
|----------|------|---------|
| Root | `.env` | Global settings, Docker Compose |
| `apps/services/auth/` | `.env` | Auth service specific |
| `apps/web/` | `.env.local` | Next.js client variables |
| `packages/db-schema/` | `.env` | Prisma CLI migrations |

### Environment Validation

All services validate their environment at startup using Zod schemas from `@repo/common`:

```typescript
import { requireEnv, authServiceEnvSchema } from '@repo/common';

// Validates and throws descriptive errors if invalid
const env = requireEnv(authServiceEnvSchema, process.env, 'Auth Service');
```

If environment validation fails, you'll see detailed error messages:

```
Auth Service environment validation failed:
  - JWT_SECRET: JWT_SECRET must be at least 32 characters for security
  - DATABASE_URL: DATABASE_URL must be a PostgreSQL connection string

Please check your .env file and ensure all required variables are set correctly.
```

## Infrastructure Services

### Starting Services

```bash
# Start all infrastructure
docker compose up -d

# Start specific services only
docker compose up -d postgres redis
docker compose up -d kafka zookeeper
```

### Service Health Checks

All services have health checks configured. Check status:

```bash
docker compose ps
```

Healthy output looks like:

```
NAME                       STATUS                    PORTS
restaurant-kafka           running (healthy)         0.0.0.0:9092->9092/tcp
restaurant-kafka-ui        running                   0.0.0.0:8082->8080/tcp
restaurant-pgadmin         running                   0.0.0.0:5050->80/tcp
restaurant-postgres        running (healthy)         0.0.0.0:5433->5432/tcp
restaurant-redis           running (healthy)         0.0.0.0:6379->6379/tcp
restaurant-redis-commander running                   0.0.0.0:8081->8081/tcp
restaurant-zookeeper       running (healthy)         0.0.0.0:2181->2181/tcp
```

### Service Ports

| Service          | External Port | Internal Port | URL                         |
| ---------------- | ------------- | ------------- | --------------------------- |
| PostgreSQL       | 5433          | 5432          | `postgres://localhost:5433` |
| pgAdmin          | 5050          | 80            | http://localhost:5050       |
| Redis            | 6379          | 6379          | `redis://localhost:6379`    |
| Redis Commander  | 8081          | 8081          | http://localhost:8081       |
| Zookeeper        | 2181          | 2181          | `localhost:2181`            |
| Kafka            | 9092          | 9092          | `localhost:9092`            |
| Kafka (internal) | -             | 29092         | `kafka:29092`               |
| Kafka UI         | 8082          | 8080          | http://localhost:8082       |

### Management UIs

| UI              | URL                   | Credentials             |
| --------------- | --------------------- | ----------------------- |
| pgAdmin         | http://localhost:5050 | admin@admin.com / admin |
| Redis Commander | http://localhost:8081 | None                    |
| Kafka UI        | http://localhost:8082 | None                    |

## Running Application Services

### Auth Service

```bash
# Development mode with hot reload
pnpm --filter @repo/auth-service dev

# Or run directly
cd apps/services/auth && pnpm dev
```

The auth service runs on http://localhost:3001

### Frontend

```bash
# Development mode with hot reload
pnpm --filter @repo/web dev

# Or run directly
cd apps/web && pnpm dev
```

The frontend runs on http://localhost:3000

## Docker Compose Override (Optional)

For running services in Docker with hot reload, create `docker-compose.override.yml`:

```yaml
version: '3.8'

services:
  auth-service:
    build:
      context: ./apps/services/auth
      dockerfile: Dockerfile.dev
    container_name: restaurant-auth-service
    volumes:
      - ./apps/services/auth/src:/app/src:delegated
      - ./packages/db-schema:/packages/db-schema:delegated
      - ./packages/redis-client:/packages/redis-client:delegated
    environment:
      NODE_ENV: development
      DATABASE_URL: postgresql://postgres:postgres@postgres:5432/restaurant_dev
      REDIS_URL: redis://redis:6379
      KAFKA_BROKERS: kafka:29092
    ports:
      - '3001:3001'
      - '9229:9229'
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
      kafka:
        condition: service_healthy
    networks:
      - restaurant-network
    command: pnpm run start:debug
```

## Networking

### Service Communication

Services running **locally** (outside Docker) connect using localhost ports:

- PostgreSQL: `localhost:5433`
- Redis: `localhost:6379`
- Kafka: `localhost:9092`

Services running **inside Docker** connect using container names:

- PostgreSQL: `postgres:5432`
- Redis: `redis:6379`
- Kafka: `kafka:29092`

## Troubleshooting

### Port Already in Use

If a port is already in use:

```bash
# Find what's using the port
lsof -i :5433

# Kill the process
kill -9 <PID>
```

### Services Not Starting

```bash
# Check logs
docker compose logs postgres
docker compose logs kafka

# Restart services
docker compose restart
```

### Database Connection Issues

1. Ensure PostgreSQL is healthy: `docker compose ps postgres`
2. Check your `DATABASE_URL` in `.env`:
   - Local: `postgresql://postgres:postgres@localhost:5433/restaurant_dev`
   - Docker: `postgresql://postgres:postgres@postgres:5432/restaurant_dev`

### Kafka Connection Issues

1. Ensure Zookeeper is healthy first
2. Wait for Kafka health check to pass (can take 30-60 seconds)
3. Use correct broker address:
   - Local: `localhost:9092`
   - Docker: `kafka:29092`

### Clean Restart

```bash
# Stop and remove everything including volumes
docker compose down -v

# Remove any orphan containers
docker compose down --remove-orphans

# Start fresh
docker compose up -d
```

## Data Persistence

Data is persisted in Docker volumes:

- `postgres_data` - PostgreSQL data
- `pgadmin_data` - pgAdmin configuration
- `redis_data` - Redis RDB snapshots
- `zookeeper_data` - Zookeeper data
- `zookeeper_log` - Zookeeper logs
- `kafka_data` - Kafka data

To reset all data:

```bash
docker compose down -v
```
